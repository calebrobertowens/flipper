import { BrowserWindow } from 'electron'
import { registerImageHandlers } from './image-handler'
import { registerFileHandlers } from './file-handler'
import { registerWatcherHandlers } from './watcher-handler'
import { registerExportHandlers } from './export-handler'

export function registerAllHandlers(win: BrowserWindow): void {
  registerImageHandlers()
  registerFileHandlers(win)
  registerWatcherHandlers(win)
  registerExportHandlers(win)
}
