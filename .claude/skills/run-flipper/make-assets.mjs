// Generate throwaway test assets for driving Flipper: a 256×256 RGB gradient
// PNG (R=x, G=y, B=128 — distinct per channel) and a size-2 "invert" 3D LUT
// (out = 1 - in, a dramatic, easy-to-eyeball transform). Writes to SCREENSHOT_DIR
// or %TEMP%\flipper-shots. Prints the two paths for use with the driver's
// `open` and `lut` commands.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

const OUT = process.env.SCREENSHOT_DIR || path.join(os.tmpdir(), 'flipper-shots')
fs.mkdirSync(OUT, { recursive: true })

const crcTable = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 }
  return t
})()
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

const W = 256, H = 256
const raw = Buffer.alloc(H * (1 + W * 3))
for (let y = 0; y < H; y++) {
  const row = y * (1 + W * 3); raw[row] = 0
  for (let x = 0; x < W; x++) { const p = row + 1 + x * 3; raw[p] = x; raw[p + 1] = y; raw[p + 2] = 128 }
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
])
const imgPath = path.join(OUT, 'test.png')
fs.writeFileSync(imgPath, png)

let cube = 'TITLE "invert-test"\nLUT_3D_SIZE 2\n'
for (let b = 0; b < 2; b++) for (let g = 0; g < 2; g++) for (let r = 0; r < 2; r++) cube += `${1 - r} ${1 - g} ${1 - b}\n`
const cubePath = path.join(OUT, 'invert.cube')
fs.writeFileSync(cubePath, cube)

console.log('image:', imgPath)
console.log('lut:  ', cubePath)
