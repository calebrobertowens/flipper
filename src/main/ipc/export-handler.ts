import { ipcMain, dialog, BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc-channels'
import type { ExportVideoRequest } from '../../shared/ipc-types'
import { exportVideo, cancelExport } from '../services/encoder'

export function registerExportHandlers(win: BrowserWindow): void {

  // ── Show save dialog (used by renderer before starting export) ──
  ipcMain.handle(IPC.SAVE_FILE_DIALOG, async (_e, options: Electron.SaveDialogOptions) => {
    const result = await dialog.showSaveDialog(win, options)
    return result.canceled ? null : result.filePath
  })

  // ── Start export ──────────────────────────────────────────────
  ipcMain.handle(IPC.EXPORT_VIDEO, async (_e, request: ExportVideoRequest) => {
    try {
      await exportVideo(request, (progress) => {
        // Push progress updates to renderer
        if (!win.isDestroyed()) {
          win.webContents.send(IPC.EXPORT_PROGRESS, progress)
        }
      })
      return { ok: true }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { ok: false, error: message }
    }
  })

  // ── Cancel running export ────────────────────────────────────
  ipcMain.handle(IPC.EXPORT_CANCEL, () => {
    cancelExport()
  })
}
