export const IPC = {
  // File
  OPEN_FILE_DIALOG: 'file:open-dialog',
  OPEN_FOLDER_DIALOG: 'file:open-folder-dialog',
  OPEN_LUT_DIALOG: 'file:open-lut-dialog',
  LIST_DIRECTORY: 'file:list-directory',
  GET_RECENT: 'file:get-recent',
  ADD_RECENT: 'file:add-recent',
  // Image
  DECODE_FRAME: 'image:decode-frame',
  READ_EXR_RAW: 'image:read-exr-raw',
  LOAD_LUT: 'image:load-lut',
  GENERATE_THUMBNAIL: 'image:generate-thumbnail',
  GET_METADATA: 'image:get-metadata',
  SCAN_SEQUENCE: 'image:scan-sequence',
  // Watcher
  START_WATCH: 'watcher:start',
  STOP_WATCH: 'watcher:stop',
  WATCH_EVENT: 'watcher:event',
  // Export
  EXPORT_VIDEO: 'export:video',
  EXPORT_PROGRESS: 'export:progress',
  EXPORT_CANCEL: 'export:cancel',
  SAVE_FILE_DIALOG: 'file:save-dialog',
  // Window
  SET_FULLSCREEN: 'window:set-fullscreen',
  GET_FULLSCREEN: 'window:get-fullscreen',
} as const
