import { ipcMain, dialog, BrowserWindow } from 'electron'
import fs from 'fs'
import path from 'path'
import { IPC } from '../../shared/ipc-channels'
import { isSupportedFormat } from '../../shared/formats'
import { getRecentFiles, addRecentFile } from '../services/recent-files'
import type { FileEntry } from '../../shared/ipc-types'

export function registerFileHandlers(win: BrowserWindow): void {
  ipcMain.handle(IPC.OPEN_FILE_DIALOG, async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [
        {
          name: 'Images',
          extensions: ['jpg','jpeg','png','gif','webp','bmp','tiff','tif','ico','heif','heic','avif','tga']
        },
        { name: 'All Files', extensions: ['*'] }
      ]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC.OPEN_FOLDER_DIALOG, async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC.OPEN_LUT_DIALOG, async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: '3D LUT', extensions: ['cube'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC.LIST_DIRECTORY, async (_, dirPath: string): Promise<FileEntry[]> => {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true })
    const files: FileEntry[] = []
    for (const e of entries) {
      if (!e.isFile()) continue
      // Skip hidden/system files (start with . or ~)
      if (e.name.startsWith('.') || e.name.startsWith('~')) continue
      if (!isSupportedFormat(e.name)) continue
      const full = path.join(dirPath, e.name)
      const stat = await fs.promises.stat(full).catch(() => null)
      if (!stat || stat.size === 0) continue
      files.push({ path: full, name: e.name, size: stat.size, mtimeMs: stat.mtimeMs })
    }
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    return files
  })

  ipcMain.handle(IPC.GET_RECENT, async () => getRecentFiles())

  ipcMain.handle(IPC.ADD_RECENT, async (_, filePath: string) => addRecentFile(filePath))

  ipcMain.handle(IPC.GET_FULLSCREEN, () => win.isFullScreen())
  ipcMain.handle(IPC.SET_FULLSCREEN, (_, flag: boolean) => win.setFullScreen(flag))
}
