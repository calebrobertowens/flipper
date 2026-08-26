import { promises as fs } from 'fs'
import type { LUTData } from '../../shared/ipc-types'

/**
 * Parse an Adobe/Resolve `.cube` 3D LUT into RGBA32F texel data ready for a
 * WebGL `TEXTURE_3D` upload. Red varies fastest in both the `.cube` table and
 * the 3D texture's X axis, so table rows map directly into the buffer in order.
 *
 * Only 3D LUTs are supported. Domain is assumed to be the default [0,1]; a
 * non-default DOMAIN_MIN/MAX is currently ignored (rare in practice).
 */
export async function parseCubeLUT(filePath: string): Promise<LUTData> {
  const text = await fs.readFile(filePath, 'utf8')

  let size = 0
  let title: string | null = null
  let rgba: Float32Array | null = null
  let writeIdx = 0   // index into rgba, in floats

  const lines = text.split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) continue

    if (line.startsWith('TITLE')) {
      const m = line.match(/"([^"]*)"/)
      title = m ? m[1] : null
      continue
    }
    if (line.startsWith('LUT_1D_SIZE')) {
      throw new Error('1D LUTs are not supported — please use a 3D .cube LUT')
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10)
      if (!Number.isFinite(size) || size < 2) {
        throw new Error(`Invalid LUT_3D_SIZE: ${line}`)
      }
      rgba = new Float32Array(size * size * size * 4)
      continue
    }
    // DOMAIN_MIN / DOMAIN_MAX and other keywords: skip (assume [0,1] domain)
    if (/^[A-Z_]/.test(line)) continue

    // Data row: "r g b"
    const parts = line.split(/\s+/)
    if (parts.length < 3) continue
    if (!rgba) throw new Error('LUT data appears before LUT_3D_SIZE')
    if (writeIdx + 4 > rgba.length) {
      throw new Error('LUT has more entries than LUT_3D_SIZE declares')
    }
    rgba[writeIdx++] = parseFloat(parts[0])
    rgba[writeIdx++] = parseFloat(parts[1])
    rgba[writeIdx++] = parseFloat(parts[2])
    rgba[writeIdx++] = 1.0
  }

  if (!rgba || size === 0) throw new Error('No LUT_3D_SIZE found in .cube file')
  if (writeIdx !== rgba.length) {
    throw new Error(`LUT entry count mismatch: expected ${size ** 3}, got ${writeIdx / 4}`)
  }

  return { size, data: rgba, title }
}
