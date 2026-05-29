import sharp from 'sharp'
import path from 'path'
import type { DecodedFrameResponse } from '../../shared/ipc-types'
import { isVideo } from '../../shared/formats'
import { decodeVideoFrame, generateVideoThumbnail } from './video-decoder'

// Sharp auto-detects animated for GIF/WebP when pages option is used
export async function decodeFrame(
  filePath: string,
  frameIndex: number
): Promise<DecodedFrameResponse> {
  if (isVideo(filePath)) return decodeVideoFrame(filePath, frameIndex)
  const ext = path.extname(filePath).toLowerCase()

  // For animated/multi-page formats, select the specific page/frame
  const options: sharp.SharpOptions = { failOn: 'none' }
  if (['.gif', '.webp', '.apng', '.tiff', '.tif'].includes(ext)) {
    options.page = frameIndex
  }

  const instance = sharp(filePath, options)
  const meta = await instance.metadata()

  const frameCount = meta.pages ?? 1
  const frameDelayMs = meta.delay?.[frameIndex] ?? 0

  const { data, info } = await instance
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  return {
    // Slice a clean copy so the underlying Node buffer pool stays safe to transfer
    buffer: new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)),
    width: info.width,
    height: info.height,
    bitDepth: 8,
    colorSpace: meta.space ?? 'srgb',
    frameCount,
    frameDelayMs,
    hasAlpha: (meta.channels ?? 3) >= 4 || info.channels === 4,
    format: meta.format ?? ext.slice(1),
  }
}

export async function generateThumbnail(
  filePath: string,
  size = 160
): Promise<{ dataUrl: string; width: number; height: number }> {
  if (isVideo(filePath)) return generateVideoThumbnail(filePath, size)
  // Use .resize() — universally available across all Sharp versions
  const { data, info } = await sharp(filePath, { failOn: 'none' })
    .resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true })

  return {
    dataUrl: `data:image/png;base64,${data.toString('base64')}`,
    width: info.width,
    height: info.height,
  }
}
