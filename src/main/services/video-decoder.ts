import { app } from 'electron'
import { spawn } from 'child_process'
import ffmpegStatic from 'ffmpeg-static'
import type { DecodedFrameResponse } from '../../shared/ipc-types'

interface VideoProbe {
  width: number
  height: number
  fps: number
  frameCount: number
}

// Keyed by file path — avoids re-probing on every frame request
const probeCache = new Map<string, VideoProbe>()

function ffmpegBin(): string {
  const raw = ffmpegStatic as string
  if (app.isPackaged) return raw.replace('app.asar', 'app.asar.unpacked')
  return raw
}

function parseDuration(stderr: string): number {
  const m = stderr.match(/Duration:\s*(\d+):(\d+):([\d.]+)/)
  if (!m) return 0
  return parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseFloat(m[3])
}

function parseFps(stderr: string): number {
  const m = stderr.match(/Stream.*?Video:.*?([\d.]+)\s+fps/)
  if (!m) return 24
  return parseFloat(m[1])
}

function parseDimensions(stderr: string): { width: number; height: number } | null {
  const m = stderr.match(/Stream.*?Video:.*?(\d{3,5})x(\d{3,5})/)
  if (!m) return null
  return { width: parseInt(m[1]), height: parseInt(m[2]) }
}

// Run ffmpeg -i <file> with no output — it exits non-zero but prints stream info to stderr.
async function probeVideo(filePath: string): Promise<VideoProbe> {
  if (probeCache.has(filePath)) return probeCache.get(filePath)!

  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin(), ['-i', filePath])
    let stderr = ''
    proc.stderr.on('data', (d: Buffer) => { stderr += d.toString() })
    proc.on('error', (err) => reject(new Error(`ffmpeg probe error: ${err.message}`)))
    proc.on('close', () => {
      const dims = parseDimensions(stderr)
      if (!dims) { reject(new Error('Could not parse video dimensions')); return }
      const fps = parseFps(stderr)
      const duration = parseDuration(stderr)
      const probe: VideoProbe = { ...dims, fps, frameCount: Math.max(Math.round(duration * fps), 1) }
      probeCache.set(filePath, probe)
      resolve(probe)
    })
  })
}

function spawnFFmpeg(args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin(), args)
    const chunks: Buffer[] = []
    let stderr = ''
    proc.stdout.on('data', (d: Buffer) => chunks.push(d))
    proc.stderr.on('data', (d: Buffer) => { stderr += d.toString() })
    proc.on('error', (err) => reject(new Error(`ffmpeg error: ${err.message}`)))
    proc.on('close', (code) => {
      if (code !== 0) reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-300)}`))
      else resolve(Buffer.concat(chunks))
    })
  })
}

export async function decodeVideoFrame(
  filePath: string,
  frameIndex: number
): Promise<DecodedFrameResponse> {
  const probe = await probeVideo(filePath)
  const ts = (frameIndex / probe.fps).toFixed(6)

  const raw = await spawnFFmpeg([
    '-ss', ts,
    '-i', filePath,
    '-frames:v', '1',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    'pipe:1'
  ])

  return {
    buffer: new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength),
    width: probe.width,
    height: probe.height,
    bitDepth: 8,
    colorSpace: 'srgb',
    frameCount: probe.frameCount,
    frameDelayMs: 0,
    hasAlpha: false,
    format: 'mov',
    fps: probe.fps
  }
}

export async function generateVideoThumbnail(
  filePath: string,
  size = 160
): Promise<{ dataUrl: string; width: number; height: number }> {
  const probe = await probeVideo(filePath)

  const png = await spawnFFmpeg([
    '-ss', '0',
    '-i', filePath,
    '-frames:v', '1',
    '-vf', `scale=${size}:${size}:force_original_aspect_ratio=decrease`,
    '-f', 'image2',
    '-vcodec', 'png',
    'pipe:1'
  ])

  const aspect = probe.width / probe.height
  let tw: number, th: number
  if (aspect >= 1) {
    tw = Math.min(size, probe.width)
    th = Math.round(tw / aspect)
  } else {
    th = Math.min(size, probe.height)
    tw = Math.round(th * aspect)
  }

  return {
    dataUrl: `data:image/png;base64,${png.toString('base64')}`,
    width: tw,
    height: th
  }
}
