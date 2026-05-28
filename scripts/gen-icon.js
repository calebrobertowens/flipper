/**
 * Generates resources/icon.ico from an SVG using Sharp.
 * Produces a multi-size ICO (16, 32, 48, 64, 128, 256 px) with PNG data inside.
 * Run with: node scripts/gen-icon.js
 */

const sharp = require('sharp')
const fs    = require('fs')
const path  = require('path')

// ── Icon design ──────────────────────────────────────────────
// Dark rounded-rect background, blue film-strip perforations top & bottom,
// white bold "F" built from rectangles (no font dependency).
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <!-- Background -->
  <rect width="256" height="256" rx="44" fill="#1a1f2e"/>

  <!-- Top film-strip perforations -->
  <rect x="18"  y="18" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="56"  y="18" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="94"  y="18" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="132" y="18" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="170" y="18" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="208" y="18" width="28" height="20" rx="4" fill="#4a9eff"/>

  <!-- Bottom film-strip perforations -->
  <rect x="18"  y="218" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="56"  y="218" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="94"  y="218" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="132" y="218" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="170" y="218" width="28" height="20" rx="4" fill="#4a9eff"/>
  <rect x="208" y="218" width="28" height="20" rx="4" fill="#4a9eff"/>

  <!-- Bold "F" — vertical bar -->
  <rect x="54"  y="58" width="44" height="144" rx="7" fill="white"/>
  <!-- Bold "F" — top crossbar (full width) -->
  <rect x="54"  y="58" width="134" height="44"  rx="7" fill="white"/>
  <!-- Bold "F" — mid crossbar (shorter) -->
  <rect x="54"  y="120" width="98" height="36"  rx="7" fill="white"/>
</svg>`

// ── Sizes to embed ───────────────────────────────────────────
const SIZES = [16, 32, 48, 64, 128, 256]

// ── ICO packer ───────────────────────────────────────────────
function packIco(pngBuffers, sizes) {
  const count      = pngBuffers.length
  const HEADER     = 6
  const DIR_ENTRY  = 16
  const dirTotal   = HEADER + DIR_ENTRY * count

  // Compute each image's byte offset from the start of the file
  const offsets = []
  let cursor = dirTotal
  for (const buf of pngBuffers) {
    offsets.push(cursor)
    cursor += buf.length
  }

  const out = Buffer.alloc(cursor)

  // ICONDIR header
  out.writeUInt16LE(0, 0)      // reserved
  out.writeUInt16LE(1, 2)      // type = 1 (ICO)
  out.writeUInt16LE(count, 4)  // number of images

  // ICONDIRENTRY × count
  for (let i = 0; i < count; i++) {
    const base = HEADER + i * DIR_ENTRY
    const sz   = sizes[i]
    out.writeUInt8(sz === 256 ? 0 : sz, base)      // width  (0 = 256)
    out.writeUInt8(sz === 256 ? 0 : sz, base + 1)  // height (0 = 256)
    out.writeUInt8(0,  base + 2)                   // color count
    out.writeUInt8(0,  base + 3)                   // reserved
    out.writeUInt16LE(1,  base + 4)                // planes
    out.writeUInt16LE(32, base + 6)                // bit count
    out.writeUInt32LE(pngBuffers[i].length, base + 8)  // bytes in image
    out.writeUInt32LE(offsets[i],           base + 12) // offset to image
  }

  // Image data
  for (let i = 0; i < pngBuffers.length; i++) {
    pngBuffers[i].copy(out, offsets[i])
  }

  return out
}

// ── Main ─────────────────────────────────────────────────────
async function main() {
  console.log('Rendering icon sizes…')
  const svgBuf = Buffer.from(SVG)

  const pngs = await Promise.all(
    SIZES.map(async (sz) => {
      const buf = await sharp(svgBuf, { density: 300 })
        .resize(sz, sz)
        .png()
        .toBuffer()
      console.log(`  ${sz}×${sz}  (${buf.length} bytes)`)
      return buf
    })
  )

  const icoPath = path.join(__dirname, '..', 'resources', 'icon.ico')
  fs.writeFileSync(icoPath, packIco(pngs, SIZES))
  console.log(`\n✓ Written to ${icoPath}`)
}

main().catch(e => { console.error(e); process.exit(1) })
