import exifr from 'exifr'
import type { MetadataResponse } from '../../shared/ipc-types'

// Strip non-serializable values (TypedArrays, Dates → ISO strings, etc.)
function sanitize(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj
  if (obj instanceof Uint8Array || Buffer.isBuffer(obj)) return `[Binary ${(obj as Buffer).length} bytes]`
  if (obj instanceof Date) return obj.toISOString()
  if (Array.isArray(obj)) return obj.map(sanitize)
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out[k] = sanitize(v)
    }
    return out
  }
  return obj
}

export async function getMetadata(filePath: string): Promise<MetadataResponse> {
  try {
    const [exif, iptc, xmp, icc] = await Promise.allSettled([
      exifr.parse(filePath, { exif: true, iptc: false, xmp: false, icc: false }),
      exifr.parse(filePath, { exif: false, iptc: true, xmp: false, icc: false }),
      exifr.parse(filePath, { exif: false, iptc: false, xmp: true, icc: false }),
      exifr.parse(filePath, { exif: false, iptc: false, xmp: false, icc: true }),
    ])

    const raw = await exifr.parse(filePath, true).catch(() => ({}))

    return {
      exif: exif.status === 'fulfilled' ? (sanitize(exif.value) as Record<string, unknown>) : null,
      iptc: iptc.status === 'fulfilled' ? (sanitize(iptc.value) as Record<string, unknown>) : null,
      xmp: xmp.status === 'fulfilled' ? (sanitize(xmp.value) as Record<string, unknown>) : null,
      icc: icc.status === 'fulfilled' && icc.value
        ? { description: (icc.value as Record<string, string>)?.ProfileDescription, colorSpace: (icc.value as Record<string, string>)?.ColorSpaceData }
        : null,
      raw: (sanitize(raw) as Record<string, unknown>) ?? {},
    }
  } catch {
    return { exif: null, iptc: null, xmp: null, icc: null, raw: {} }
  }
}
