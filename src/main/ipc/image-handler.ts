import { ipcMain } from 'electron'
import { promises as fs } from 'fs'
import { IPC } from '../../shared/ipc-channels'
import { decodeFrame, generateThumbnail } from '../services/decoder'
import { getMetadata } from '../services/exif'
import { scanForSequence } from '../services/sequence-scanner'
import { parseCubeLUT } from '../services/lut-parser'

export function registerImageHandlers(): void {
  ipcMain.handle(IPC.READ_EXR_RAW, async (_, filePath: string) => {
    const buf = await fs.readFile(filePath)
    return new Uint8Array(buf)
  })

  ipcMain.handle(IPC.DECODE_FRAME, async (_, filePath: string, frameIndex = 0) => {
    try {
      return await decodeFrame(filePath, frameIndex)
    } catch (e) {
      // Re-throw with a clean message — the renderer's catch block will show it
      throw new Error(`Cannot decode "${filePath}": ${(e as Error).message}`)
    }
  })

  ipcMain.handle(IPC.GENERATE_THUMBNAIL, async (_, filePath: string, size = 160) => {
    try {
      return await generateThumbnail(filePath, size)
    } catch {
      // Thumbnail failure is non-fatal — return null, renderer shows placeholder
      return null
    }
  })

  ipcMain.handle(IPC.GET_METADATA, async (_, filePath: string) => {
    return getMetadata(filePath)
  })

  ipcMain.handle(IPC.SCAN_SEQUENCE, async (_, directory: string, hint?: string) => {
    return scanForSequence(directory, hint)
  })

  ipcMain.handle(IPC.LOAD_LUT, async (_, filePath: string) => {
    try {
      return await parseCubeLUT(filePath)
    } catch (e) {
      throw new Error(`Cannot load LUT "${filePath}": ${(e as Error).message}`)
    }
  })
}
