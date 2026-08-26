// REPL driver for Flipper (Electron). Drives the built app via Playwright.
//
// Designed for agents on Windows: it processes commands one-at-a-time, awaiting
// each before the next, so you can either type interactively OR pipe a script:
//
//   printf 'launch\nopen C:\\path\\img.png\nss shot\nquit\n' | node driver.mjs
//
// The interesting UI tricks live here as commands (open via fabricated drop,
// lut via main-process dialog stub, slider via React's value setter) — see the
// COMMANDS map. Screenshots land in %TEMP%\flipper-shots (override SCREENSHOT_DIR).
import pw from 'playwright-core'
import * as readline from 'node:readline'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const electron = pw._electron
const APP_DIR = path.resolve(import.meta.dirname, '../../..')   // repo root
const SHOT_DIR = process.env.SCREENSHOT_DIR || path.join(os.tmpdir(), 'flipper-shots')
fs.mkdirSync(SHOT_DIR, { recursive: true })

const electronBin = process.platform === 'win32'
  ? path.join(APP_DIR, 'node_modules', 'electron', 'dist', 'electron.exe')
  : process.platform === 'darwin'
    ? path.join(APP_DIR, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron')
    : path.join(APP_DIR, 'node_modules/electron/dist/electron')

let app = null
let page = null
const errors = []

const COMMANDS = {
  async launch() {
    if (app) return console.log('already launched')
    if (!fs.existsSync(path.join(APP_DIR, 'out', 'main', 'index.js'))) {
      console.log('WARN: out/main/index.js missing — run `npm run build` first')
    }
    app = await electron.launch({ executablePath: electronBin, args: [APP_DIR], timeout: 60_000 })
    page = await app.firstWindow()
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
    await page.waitForLoadState('domcontentloaded')
    // Electron has no clean "React mounted + WebGL initialised" signal; wait for
    // the side panel to render, then a beat for the GL context to come up.
    await page.waitForSelector('.app-shell', { timeout: 15_000 }).catch(() => {})
    await page.waitForTimeout(2500)
    console.log('launched.', app.windows().length, 'window(s)')
  },

  async ss(name) {
    if (!page) return console.log('ERROR: launch first')
    const f = path.join(SHOT_DIR, (name || `ss-${Date.now()}`) + '.png')
    await page.screenshot({ path: f })
    console.log('screenshot:', f)
  },

  // Load an image WITHOUT the native open dialog. The drop handler reads
  // file.path (an Electron extension), so we fabricate a File with .path set
  // and dispatch a drop on the app shell.
  async open(filePath) {
    if (!page) return console.log('ERROR: launch first')
    if (!filePath) return console.log('usage: open <absolute-image-path>')
    const r = await page.evaluate((p) => {
      const el = document.querySelector('.app-shell')
      if (!el) return 'NO_SHELL'
      const dt = new DataTransfer()
      const name = p.split(/[\\/]/).pop()
      const file = new File([new Uint8Array([0])], name, {})
      Object.defineProperty(file, 'path', { value: p })
      dt.items.add(file)
      const ev = new DragEvent('drop', { bubbles: true, cancelable: true })
      Object.defineProperty(ev, 'dataTransfer', { value: dt })
      el.dispatchEvent(ev)
      return 'DROPPED ' + name
    }, filePath)
    await page.waitForTimeout(2000)
    console.log('open →', r)
  },

  // Apply a .cube LUT. The Load button opens a native dialog we can't click, so
  // stub dialog.showOpenDialog in the MAIN process to return our path, then
  // click the button — the IPC handler picks up the stub.
  async lut(cubePath) {
    if (!app || !page) return console.log('ERROR: launch first')
    if (!cubePath) return console.log('usage: lut <absolute-.cube-path>')
    await app.evaluate(({ dialog }, p) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] })
    }, cubePath)
    const r = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')]
        .find((x) => /Load .*LUT|Replace/i.test(x.textContent || ''))
      if (!b) return 'NO_BTN'
      b.click(); return 'CLICKED'
    })
    await page.waitForTimeout(2000)
    console.log('lut →', r)
  },

  // Set a labelled range slider (Exposure/Gamma/Contrast/Saturation/Temp/Tint/
  // Intensity) through React's onChange via the native value setter.
  async slider(arg) {
    if (!page) return console.log('ERROR: launch first')
    const sp = (arg || '').lastIndexOf(' ')
    if (sp < 0) return console.log('usage: slider <label> <value>')
    const label = arg.slice(0, sp).trim()
    const value = arg.slice(sp + 1).trim()
    const r = await page.evaluate(({ label, value }) => {
      const rows = [...document.querySelectorAll('.slider-row')]
      const row = rows.find((x) => x.querySelector('.slider-label')?.textContent?.trim() === label)
      if (!row) return 'NO_ROW:' + label
      const input = row.querySelector('input[type=range]')
      if (!input) return 'NO_INPUT'
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(input, String(value))
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
      return 'OK'
    }, { label, value })
    await page.waitForTimeout(300)
    console.log('slider', JSON.stringify(label), value, '→', r)
  },

  // Click a button/tab by its visible text (e.g. a channel toggle, Reset).
  async click(text) {
    if (!page) return console.log('ERROR: launch first')
    const r = await page.evaluate((t) => {
      const els = [...document.querySelectorAll('button, .side-panel-tab, [role="button"]')]
      const el = els.find((e) => e.textContent?.trim() === t) ?? els.find((e) => e.textContent?.includes(t))
      if (!el) return 'NOT_FOUND'
      el.click(); return 'OK'
    }, text)
    console.log('click', JSON.stringify(text), '→', r)
  },

  async eval(expr) {
    if (!page) return console.log('ERROR: launch first')
    try { console.log(JSON.stringify(await page.evaluate(expr))) }
    catch (e) { console.log('ERROR:', e.message) }
  },

  errors() { console.log(errors.length ? JSON.stringify(errors, null, 2) : '(no console errors)') },

  async quit() { if (app) await app.close().catch(() => {}); app = null; page = null },
  help() { console.log('commands:', Object.keys(COMMANDS).join(', ')) },
}

// ── Sequential command pump: works for interactive input AND piped scripts ──
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'driver> ' })
const queue = []
let pumping = false
let closed = false

async function pump() {
  if (pumping) return
  pumping = true
  while (queue.length) {
    const line = queue.shift().trim()
    if (line) {
      const sp = line.indexOf(' ')
      const cmd = sp < 0 ? line : line.slice(0, sp)
      const rest = sp < 0 ? '' : line.slice(sp + 1)
      const fn = COMMANDS[cmd]
      if (!fn) console.log('unknown:', cmd, '— try: help')
      else { try { await fn(rest) } catch (e) { console.log('ERROR:', e.message) } }
      if (cmd === 'quit') { rl.close(); process.exit(0) }
    }
    rl.prompt()
  }
  pumping = false
  if (closed) { await COMMANDS.quit(); process.exit(0) }
}

rl.on('line', (l) => { queue.push(l); pump() })
rl.on('close', () => { closed = true; pump() })

console.log('Flipper driver — "help" for commands, "launch" to start')
rl.prompt()
