/**
 * Video encoder — pipes Sharp-decoded RGBA frames to FFmpeg stdin.
 * Produces H.264 in a QuickTime .mov container.
 */

import { app } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import ffmpegStatic from 'ffmpeg-static'
import { decodeFrame } from './decoder'
import type { ExportVideoRequest, ExportProgress } from '../../shared/ipc-types'

/** Returns the FFmpeg binary path, handling both dev and packaged scenarios. */
function ffmpegBin(): string {
  const raw = ffmpegStatic as string
  if (app.isPackaged) {
    // In packaged asar builds, the unpacked path replaces 'app.asar'
    return raw.replace('app.asar', 'app.asar.unpacked')
  }
  return raw
}

// Active process — one export at a time
let activeProcess: ChildProcess | null = null
let cancelRequested = false

export function cancelExport(): void {
  cancelRequested = true
  activeProcess?.kill('SIGTERM')
  activeProcess = null
}

export async function exportVideo(
  request: ExportVideoRequest,
  onProgress: (p: ExportProgress) => void
): Promise<void> {
  const { framePaths, outputPath, fps, crf, preset } = request
  const totalFrames = framePaths.length

  if (totalFrames === 0) throw new Error('No frames to export')

  cancelRequested = false

  // ── Probe first frame for dimensions ──────────────────────
  const first = await decodeFrame(framePaths[0].filePath, framePaths[0].frameIndex)
  const { width, height } = first

  return new Promise<void>((resolve, reject) => {
    const bin = ffmpegBin()

    const args = [
      '-y',                              // overwrite output
      '-f', 'rawvideo',
      '-pixel_format', 'rgba',
      '-video_size', `${width}x${height}`,
      '-framerate', String(fps),
      '-i', 'pipe:0',                    // raw frames from stdin
      // yuv420p requires even dimensions; pad odd sources up by 1px (black) so
      // libx264 can open the encoder. No-op when width/height are already even.
      '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
      '-c:v', 'libx264',
      '-crf', String(crf),
      '-preset', preset,
      '-pix_fmt', 'yuv420p',             // required for compatibility
      '-movflags', '+faststart',         // web-optimised moov atom placement
      outputPath
    ]

    const proc = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'] })
    activeProcess = proc

    let ffmpegError = ''
    proc.stderr?.on('data', (data: Buffer) => {
      ffmpegError += data.toString()
    })

    proc.on('error', (err) => {
      activeProcess = null
      reject(new Error(`FFmpeg spawn error: ${err.message}`))
    })

    proc.on('close', (code) => {
      activeProcess = null
      if (cancelRequested) {
        onProgress({ stage: 'cancelled', framesProcessed: 0, totalFrames, percent: 0, message: 'Export cancelled' })
        resolve()  // treat cancel as clean exit (caller checks stage)
      } else if (code !== 0) {
        const msg = ffmpegError.slice(-400)  // last 400 chars of stderr for diagnostics
        reject(new Error(`FFmpeg exited with code ${code}: ${msg}`))
      } else {
        onProgress({ stage: 'done', framesProcessed: totalFrames, totalFrames, percent: 100, message: 'Export complete' })
        resolve()
      }
    })

    // ── Stream frames to FFmpeg stdin asynchronously ───────
    ;(async () => {
      try {
        for (let i = 0; i < totalFrames; i++) {
          if (cancelRequested) break

          const { filePath, frameIndex } = framePaths[i]
          const decoded = await decodeFrame(filePath, frameIndex)

          // Back-pressure: wait for drain if buffer is full
          const buf = Buffer.from(decoded.buffer)
          const ok = proc.stdin!.write(buf)
          if (!ok) {
            await new Promise<void>((res) => proc.stdin!.once('drain', res))
          }

          const percent = Math.round(((i + 1) / totalFrames) * 100)
          onProgress({
            stage: 'encoding',
            framesProcessed: i + 1,
            totalFrames,
            percent,
            message: `Encoding frame ${i + 1} of ${totalFrames}…`
          })
        }
      } catch (err) {
        proc.kill('SIGTERM')
        reject(err)
      } finally {
        proc.stdin!.end()
      }
    })()
  })
}
