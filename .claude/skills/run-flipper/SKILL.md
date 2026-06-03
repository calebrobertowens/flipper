---
name: run-flipper
description: Build, run, and drive the Flipper Electron image viewer to verify changes in the real app. Use when asked to run/start/launch Flipper, screenshot it, load an image or LUT in it, drive its color-correction UI, or confirm a rendering change works end-to-end (not just type-check or tests).
---

Flipper is an Electron + React + WebGL2 app. To verify behaviour you launch the
**built** app under Playwright (`playwright-core`, a devDependency) and drive it
with the REPL at `.claude/skills/run-flipper/driver.mjs`. Launch is slow (~6s)
and there is no GPU-ready signal, so the driver waits on `.app-shell` + a beat.

All paths below are relative to the repo root. Windows-first (no xvfb needed).

## Build first

```powershell
npm run build   # produces out/{main,preload,renderer}; the driver warns if missing
```

Re-run after changing `src/`. The driver loads `out/main/index.js`, not the dev
server — it will run stale code if you skip the rebuild.

## Run (agent path — pipe a script)

The driver processes commands sequentially (awaiting each), so pipe a newline-
separated script and it runs start-to-finish, then exits on `quit`:

```bash
node .claude/skills/run-flipper/make-assets.mjs   # prints an image + .cube path
printf 'launch\nopen C:\\Users\\you\\AppData\\Local\\Temp\\flipper-shots\\test.png\nss 01-image\nslider Saturation 0\nss 02-grey\nslider Saturation 1\nlut C:\\Users\\you\\AppData\\Local\\Temp\\flipper-shots\\invert.cube\nss 03-lut\nerrors\nquit\n' | node .claude/skills/run-flipper/driver.mjs
```

Then **open the screenshots** in `%TEMP%\flipper-shots\` (override with
`SCREENSHOT_DIR`) and look at them. A blank viewer = the WebGL/shader failed to
init — check the `errors` output.

## Commands

| command | what it does |
|---|---|
| `launch` | launch the built app, wait for the UI + GL context |
| `ss [name]` | screenshot → `%TEMP%\flipper-shots\<name>.png` |
| `open <abs-path>` | load an image — **fabricated drop**, no native dialog (see Gotchas) |
| `lut <abs-.cube>` | apply a 3D LUT — **stubs the native dialog in main**, then clicks Load |
| `slider <label> <value>` | set a labelled range slider via React's onChange (Exposure, Gamma, Contrast, Saturation, Temp, Tint, Intensity) |
| `click <text>` | click a button/tab by visible text (channel toggles, Reset) |
| `eval <js>` | run JS in the renderer, print JSON |
| `errors` | dump collected console errors / page errors |
| `quit` | close the app and exit |

## Test assets

`node .claude/skills/run-flipper/make-assets.mjs` writes a 256×256 RGB gradient
(`test.png`, R=x G=y B=128 — distinct per channel) and a size-2 invert LUT
(`invert.cube`, out = 1 − in). The invert LUT flips the gradient's corners
(blue↔yellow, magenta↔green) — easy to confirm by eye. Or point `open`/`lut` at
any real file on disk.

## Gotchas

- **No native file dialogs.** Playwright can't click OS dialogs. `open` bypasses
  it by dispatching a `drop` with a fabricated `File` whose `.path` is set (the
  drop handler reads `file.path`, an Electron extension). `lut` overrides
  `dialog.showOpenDialog` in the **main** process via `app.evaluate(...)` before
  clicking Load, so the IPC handler returns our path.
- **Sliders are React-controlled.** Setting `input.value` won't fire onChange —
  use the native value-setter + `dispatchEvent('input')` (the driver does this).
- **`firstWindow()` is the app window** here (single BrowserWindow, no splash /
  BrowserView), so no window-hunting needed — unlike many Electron apps.
- **Rebuild before launch.** The driver runs `out/`, not the Vite dev server.

## Run (human path)

```powershell
npm run dev   # opens a hot-reloading window; Ctrl-C to quit
```
