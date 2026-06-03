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

Decoded frames are stored in `FrameCache` (LRU, 512 MB cap). `ViewerCanvas` reads from cache and calls `WebGLRenderer.uploadImage(..., bitDepth)`.

### WebGL renderer

`WebGLRenderer` (`src/renderer/src/gl/WebGLRenderer.ts`) manages a single fullscreen quad with one texture slot. `uploadImage` selects between `gl.RGBA` + `UNSIGNED_BYTE` (8-bit) and `gl.RGBA32F` + `FLOAT` (EXR) based on `bitDepth`. Float textures need `OES_texture_float_linear` for LINEAR filtering — the renderer probes for this on init and falls back to `NEAREST` without it.

All display transforms (zoom, pan, rotation, mirror) are done in the vertex shader. Exposure/gamma/channel selection/false-color are done in the fragment shader via uniforms set in `WebGLRenderer.draw(RenderState)`. The shader never needs changing to support new pixel formats — float data is handled entirely by the upload path.

### State

One flat Zustand store with Immer (`src/renderer/src/store/index.ts`), logically split into slices: Viewer, Playback, Channel, UI, Library, Export. All slices and actions live in a single `create()` call — no separate slice files.

Two actions update the current image: `setCurrentFile` resets zoom, pan, and rotation to defaults (used when opening a new file), while `updateCurrentFrame` preserves those values (used during sequence playback frame advancement). Use `updateCurrentFrame` whenever the viewport state should survive the frame change.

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
