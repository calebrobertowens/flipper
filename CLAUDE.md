# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # start dev server + Electron (hot reload)
npm run build      # production build (all three bundles)
npm run dist       # build + package Windows installer
npx tsc --build --noEmit  # type-check without emitting (root tsconfig is solution-style; plain `tsc --noEmit` checks nothing)
```

There is no test suite.

## Architecture

Flipper is an Electron app using electron-vite, split into three isolated bundles:

- **Main process** (`src/main/`) — Node.js, runs Sharp/FFmpeg/fs operations, owns all IPC handlers
- **Preload** (`src/preload/index.ts`) — bridges IPC to the renderer via `contextBridge`
- **Renderer** (`src/renderer/src/`) — React + WebGL2, no direct Node access

### IPC pattern

Every feature that crosses the process boundary follows the same four-file chain:

1. `src/shared/ipc-channels.ts` — add the channel name constant
2. `src/shared/ipc-types.ts` — add request/response interfaces
3. `src/main/ipc/<handler>.ts` — register `ipcMain.handle(IPC.CHANNEL, ...)`, then list in `src/main/ipc/index.ts`
4. `src/preload/index.ts` — expose via `ipcRenderer.invoke`

`window.api` in the renderer is typed automatically — `ElectronAPI` is inferred from `typeof api` in the preload, so adding a method there immediately makes it available and typed in the renderer with no separate `.d.ts` needed.

### Frame decode flow

`useImageLoader.loadFrame` is the single entry point for all decoding. It only branches on EXR in the renderer; everything else goes through `window.api.decodeFrame`, and the main process decides what to do:

- **Standard formats** (`.jpg`, `.png`, `.tiff`, etc.) → `window.api.decodeFrame` → main process `decoder.ts` (Sharp) → returns `DecodedFrameResponse { buffer: Uint8Array, width, height, bitDepth: 8|16, ... }`
- **EXR** (`.exr`) → `src/renderer/src/services/exr-loader.ts` (three.js EXRLoader in renderer process) → main process only reads raw bytes via `READ_EXR_RAW`; parsing + Float32Array construction stays in the renderer → returns `DecodedFrameResponse { buffer: Uint8Array (Float32 bytes), bitDepth: 32 }`
- **Video** (`.mov`, ProRes) → `window.api.decodeFrame` → `decoder.ts` re-routes via `isVideo()` to `video-decoder.ts`, which shells out to the `ffmpeg-static` binary: `probeVideo` reads dimensions/fps/frameCount from `ffmpeg -i` stderr (cached per path), then each frame is extracted with `-ss <ts> -frames:v 1 -f rawvideo -pix_fmt rgba` → returns `DecodedFrameResponse { bitDepth: 8, fps, ... }`. The frame is seeked by timestamp (`frameIndex / fps`), so any frame is decodable on demand.

Decoded frames are stored in `FrameCache` (`src/renderer/src/cache/FrameCache.ts`, LRU, 512 MB cap). `ViewerCanvas` reads from cache and calls `WebGLRenderer.uploadImage(..., bitDepth)`. Besides the LRU map, the cache keeps a per-path index of resident frame indices (`cachedFrames`/`cachedCount`) so the UI can cheaply query which region of a clip is cached (e.g. to paint a cached-region bar on the scrubber).

### Playback loop

`usePlayback` (`src/renderer/src/hooks/usePlayback.ts`) drives a single `requestAnimationFrame` loop. Decode is **decoupled from display**: the RAF tick only ever displays frames already resident in `FrameCache` and never decodes on the display path. Two things keep it fed:

- **Prefetch** — every tick calls `fillAhead`, decoding the next `PREFETCH_AHEAD` (4) frames in the current play direction into the cache via background `decodeFrame` calls, deduped against both the cache and an `inFlightRef` set of pending keys.
- **Cache-frontier hold** — when the next frame to show isn't cached yet, the tick requests it and returns *without* advancing the clock or direction, so playback waits at the frontier instead of stuttering past it; it displays the frame the instant it lands.

The effect restarts only on play/pause or a change of `sessionKey` (the sequence identity or single file path) — **not** per frame. Everything else (fps, loop mode, current index) is read inside the tick via `useStore.getState()` to avoid stale-closure bugs. Bounce direction lives in a ref so it survives ticks without restarting the loop.

### Two frame-coordinate models

Playback addresses frames through `coordsFor`, which maps a logical index to `(filePath, frameIndex)` cache coordinates differently depending on the source:

- **Image sequence** (`sequenceInfo` set) — many single-frame files. The logical index is `selectedIndex`, total is `sequenceInfo.files.length`, and each frame is `(sequenceInfo.files[idx], 0)`. Advancing calls `updateCurrentFrame` (changes `currentFilePath`) + `setSelectedIndex`. Sequences are detected by `detectSequence` in `src/shared/sequence.ts` (groups files by dir+prefix+ext, largest run wins, derives a `%0Nd` pattern).
- **In-file animation** (multi-frame file, e.g. video/GIF) — one file with many frames. The logical index is `frameIndex`, total is `frameCount`, and each frame is `(currentFilePath, idx)`. Advancing calls `setFrameIndex`.

### WebGL renderer

`WebGLRenderer` (`src/renderer/src/gl/WebGLRenderer.ts`) manages a single fullscreen quad with one texture slot. `uploadImage` selects between `gl.RGBA` + `UNSIGNED_BYTE` (8-bit) and `gl.RGBA32F` + `FLOAT` (EXR) based on `bitDepth`. Float textures need `OES_texture_float_linear` for LINEAR filtering — the renderer probes for this on init and falls back to `NEAREST` without it.

All display transforms (zoom, pan, rotation, mirror) are done in the vertex shader. Exposure/gamma/channel selection/false-color, the primary color grade (exposure/gamma/saturation), and the 3D LUT are all done in the fragment shader via uniforms set in `WebGLRenderer.draw(RenderState)`. The shader never needs changing to support new pixel formats — float data is handled entirely by the upload path.

### Color grading & 3D LUT

Two display-only color stages live entirely in the fragment shader, applied after exposure/gamma and before false-color/channel isolation:

- **Primary grade** — exposure/gamma/saturation scalars carried on `RenderState`, clamped in the store actions (`setGamma`, `setSaturation`, etc.). `resetColorCorrection` returns them to identity. No textures involved.
- **3D LUT** (`.cube`) — loaded via the `LOAD_LUT` IPC channel: the main process `lut-parser.ts` reads the `.cube` file and returns `LUTData { size, data: Float32Array, title }` with red varying fastest, ready for a `TEXTURE_3D` upload (only 3D LUTs; `[0,1]` domain assumed). The renderer samples it as a `sampler3D`, blended by `lut3dMix`.

The multi-MB LUT `Float32Array` is **not** kept in the Zustand store — Immer should not deep-track it. Instead it lives in the module-level singleton `src/renderer/src/gl/lutData.ts` (`setLoadedLUT`/`getLoadedLUT`), and the store holds only lightweight metadata (`lutName`, `lut3dEnabled`, `lut3dMix`) plus a `lutVersion` counter. `setLUT`/`clearLUT` bump `lutVersion`; `ViewerCanvas` watches it and (re)uploads the buffer to the GPU via `uploadLUT3D`/`clearLUT3D` only when it changes. Follow this pattern for any other large GPU-bound asset: store the bytes outside Immer, drive uploads with a version counter.

### State

One flat Zustand store with Immer (`src/renderer/src/store/index.ts`), logically split into slices: Viewer, Playback, Channel, Color correction, UI, Library, Export. All slices and actions live in a single `create()` call — no separate slice files.

Two actions update the current image: `setCurrentFile` resets zoom, pan, and rotation to defaults (used when opening a new file), while `updateCurrentFrame` preserves those values (used during sequence playback frame advancement). Use `updateCurrentFrame` whenever the viewport state should survive the frame change. See *Two frame-coordinate models* above for how `selectedIndex`/`frameIndex` distinguish sequence vs. in-file playback.

### Adding a new image format

1. Add the extension to `src/shared/formats.ts` (either `SHARP_FORMATS` if Sharp handles it, or a new set like `EXR_FORMATS` / `VIDEO_FORMATS`)
2. Update `isSupportedFormat()` to include the new set
3. Route decoding in one of two places, depending on which process decodes:
   - **Main-process decode** → add the routing check inside `decoder.ts` (e.g. how `isVideo()` defers to `video-decoder.ts`). `loadFrame` needs no change — it already calls `window.api.decodeFrame` for everything non-EXR.
   - **Renderer-process decode** → branch in `useImageLoader.loadFrame` by extension (e.g. how `.exr` calls `decodeEXR`) and add a service under `src/renderer/src/services/`

### Build notes

- `externalizeDepsPlugin()` in `electron.vite.config.ts` externalizes all `node_modules` from main/preload bundles. Renderer deps (e.g. `three`) are bundled by Vite normally — just add to `dependencies`.
- Sharp requires a native rebuild against Electron's Node version. This runs automatically via the `postinstall` script (`electron-rebuild -f -w sharp`). Re-run it after changing Electron versions.
- The FFmpeg binary from `ffmpeg-static` needs an `app.asar.unpacked` path fix in packaged builds — see `encoder.ts`:`ffmpegBin()`.
