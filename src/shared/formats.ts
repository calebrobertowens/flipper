export const SHARP_FORMATS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.tif',
  '.ico', '.heif', '.heic', '.avif', '.svg', '.tga'
])

export const EXR_FORMATS = new Set(['.exr'])
export const VIDEO_FORMATS = new Set(['.mov'])

export const ANIMATED_FORMATS = new Set(['.gif', '.webp', '.apng'])
export const MULTIPAGE_FORMATS = new Set(['.tiff', '.tif'])

export function isSupportedFormat(filePath: string): boolean {
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
  return SHARP_FORMATS.has(ext) || EXR_FORMATS.has(ext) || VIDEO_FORMATS.has(ext)
}

export function isVideo(filePath: string): boolean {
  return VIDEO_FORMATS.has(filePath.slice(filePath.lastIndexOf('.')).toLowerCase())
}

export function isEXR(filePath: string): boolean {
  return EXR_FORMATS.has(filePath.slice(filePath.lastIndexOf('.')).toLowerCase())
}

export function isAnimated(filePath: string): boolean {
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
  return ANIMATED_FORMATS.has(ext)
}

export function isMultiPage(filePath: string): boolean {
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
  return MULTIPAGE_FORMATS.has(ext)
}

export function getExtension(filePath: string): string {
  return filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
}
