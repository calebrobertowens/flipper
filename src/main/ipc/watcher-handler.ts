import { ipcMain, BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc-channels'
import { startWatch, stopWatch } from '../services/watcher'
import type { WatchEvent } from '../../shared/ipc-types'

export function registerWatcherHandlers(win: BrowserWindow): void {
  ipcMain.handle(IPC.START_WATCH, async (_, directory: string) => {
    startWatch(directory, (event: WatchEvent) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC.WATCH_EVENT, event)
      }
    })
  })

  ipcMain.handle(IPC.STOP_WATCH, async (_, directory: string) => {
    await stopWatch(directory)
  })
}
