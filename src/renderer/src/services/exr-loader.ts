import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js'
import { FloatType } from 'three'
import type { DecodedFrameResponse } from '@shared/ipc-types'

const loader = new EXRLoader().setDataType(FloatType)

function padRGBtoRGBA(rgb: Float32Array, pixelCount: number): Float32Array {
  const rgba = new Float32Array(pixelCount * 4)
  for (let i = 0; i < pixelCount; i++) {
    rgba[i * 4 + 0] = rgb[i * 3 + 0]
    rgba[i * 4 + 1] = rgb[i * 3 + 1]
    rgba[i * 4 + 2] = rgb[i * 3 + 2]
    rgba[i * 4 + 3] = 1.0
  }
  return rgba
}

export async function decodeEXR(filePath: string): Promise<DecodedFrameResponse> {
  const rawBytes = await window.api.readEXRRaw(filePath)
  const ab = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer

  const result = loader.parse(ab) as { data: Float32Array; width: number; height: number; format: number }
  const { data, width, height } = result

  const channels = data.length / (width * height)
  const rgbaData = channels === 4 ? data : padRGBtoRGBA(data, width * height)
  const hasAlpha = channels === 4

  // Wrap the Float32Array bytes as Uint8Array for FrameCache storage
  const buffer = new Uint8Array(rgbaData.buffer, rgbaData.byteOffset, rgbaData.byteLength)

  return {
    buffer,
    width,
    height,
    bitDepth: 32,
    colorSpace: 'linear',
    frameCount: 1,
    frameDelayMs: 0,
    hasAlpha,
    format: 'exr',
  }
}
