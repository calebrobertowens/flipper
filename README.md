# Flipper

A professional desktop image viewer built with Electron, React, and WebGL.

## Features

- **Format support** — JPEG, PNG, WebP (animated), GIF (animated), BMP, TIFF (multi-page), TGA, ICO, HEIF/HEIC, AVIF, SVG, OpenEXR (float32 HDR), QuickTime .mov (ProRes)
- **WebGL2 renderer** — zoom, pan, rotate 90°, mirror H/V, fit-to-window
- **Channel analysis** — RGB, R, G, B, A, RGBA+checkerboard, Luminance, Hue, Saturation, Value
- **Display controls** — Exposure (±10 stops), Gamma (0.1–4.0), False-color heatmap LUT
- **Color picker** — click any pixel for RGBA/HEX readout
- **Sequence playback** — auto-detects numbered image sequences, plays back with scrubber, FPS control, loop/bounce modes
- **Thumbnail strip** — filmstrip view for folder browsing
- **Metadata panel** — EXIF/IPTC/XMP display
- **Video export** — export sequences or animated images to QuickTime .mov (H.264)
- **Dark / light theme**

## Stack

- Electron + electron-vite
- React + TypeScript
- WebGL2 (custom GLSL shaders)
- Sharp (image decoding)
- Zustand + Immer (state management)
- FFmpeg via fluent-ffmpeg + ffmpeg-static (video export)

## Development

```bash
npm install
npm run dev
```

## Build

```bash
# Production build
npm run build

# Full Windows installer
npm run dist
```

## Roadmap

- ~~OpenEXR support (float32 HDR via three.js EXR parser + RGBA32F WebGL texture)~~ ✓
- ~~ProRes .mov playback (FFmpeg frame extraction)~~ ✓
- ~~macOS build with code signing + notarization (electron-builder + GitHub Actions)~~ ✓
- Linux builds
- Windows code signing

## License

MIT
