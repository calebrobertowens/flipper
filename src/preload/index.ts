import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc-channels'
import type {
  DecodedFrameResponse,
  LUTData,
  ThumbnailResponse,
  MetadataResponse,
  FileEntry,
  SequenceInfo,
  WatchEvent,
  ExportVideoRequest,
  ExportProgress
} from '../shared/ipc-types'

const api = {
  // File operations
  openFileDialog: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC.OPEN_FILE_DIALOG),

  openFolderDialog: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC.OPEN_FOLDER_DIALOG),

  openLUTDialog: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC.OPEN_LUT_DIALOG),

  loadLUT: (filePath: string): Promise<LUTData> =>
    ipcRenderer.invoke(IPC.LOAD_LUT, filePath),

  listDirectory: (dirPath: string): Promise<FileEntry[]> =>
    ipcRenderer.invoke(IPC.LIST_DIRECTORY, dirPath),

  getRecentFiles: (): Promise<string[]> =>
    ipcRenderer.invoke(IPC.GET_RECENT),

  addRecentFile: (filePath: string): Promise<void> =>
    ipcRenderer.invoke(IPC.ADD_RECENT, filePath),

  // Image operations
  decodeFrame: (filePath: string, frameIndex = 0): Promise<DecodedFrameResponse> =>
    ipcRenderer.invoke(IPC.DECODE_FRAME, filePath, frameIndex),

  readEXRRaw: (filePath: string): Promise<Uint8Array> =>
    ipcRenderer.invoke(IPC.READ_EXR_RAW, filePath),

  generateThumbnail: (filePath: string, size?: number): Promise<ThumbnailResponse> =>
    ipcRenderer.invoke(IPC.GENERATE_THUMBNAIL, filePath, size),

  getMetadata: (filePath: string): Promise<MetadataResponse> =>
    ipcRenderer.invoke(IPC.GET_METADATA, filePath),

  scanSequence: (directory: string, hint?: string): Promise<SequenceInfo | null> =>
    ipcRenderer.invoke(IPC.SCAN_SEQUENCE, directory, hint),

  // File watcher
  startWatch: (directory: string): Promise<void> =>
    ipcRenderer.invoke(IPC.START_WATCH, directory),

  stopWatch: (directory: string): Promise<void> =>
    ipcRenderer.invoke(IPC.STOP_WATCH, directory),

  onWatchEvent: (callback: (event: WatchEvent) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, event: WatchEvent) => callback(event)
    ipcRenderer.on(IPC.WATCH_EVENT, handler)
    return () => ipcRenderer.off(IPC.WATCH_EVENT, handler)
  },

  // Window
  setFullscreen: (flag: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.SET_FULLSCREEN, flag),

  getFullscreen: (): Promise<boolean> =>
    ipcRenderer.invoke(IPC.GET_FULLSCREEN),

  // Menu events → renderer
  onMenuEvent: (
    channel: string,
    callback: (...args: unknown[]) => void
  ): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, ...args: unknown[]) => callback(...args)
    ipcRenderer.on(channel, handler)
    return () => ipcRenderer.off(channel, handler)
  },

  // Export
  showSaveDialog: (options: Electron.SaveDialogOptions): Promise<string | null> =>
    ipcRenderer.invoke(IPC.SAVE_FILE_DIALOG, options),

  exportVideo: (request: ExportVideoRequest): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC.EXPORT_VIDEO, request),

  cancelExport: (): Promise<void> =>
    ipcRenderer.invoke(IPC.EXPORT_CANCEL),

  onExportProgress: (callback: (p: ExportProgress) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, p: ExportProgress) => callback(p)
    ipcRenderer.on(IPC.EXPORT_PROGRESS, handler)
    return () => ipcRenderer.off(IPC.EXPORT_PROGRESS, handler)
  }
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api
