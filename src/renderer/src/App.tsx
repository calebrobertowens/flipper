import React, { useRef, useEffect } from 'react'
import { useStore } from './store'
import { Toolbar } from './components/layout/Toolbar'
import { SidePanel } from './components/layout/SidePanel'
import { StatusHud } from './components/layout/StatusHud'
import { ViewerCanvas } from './components/viewer/ViewerCanvas'
import { ThumbnailStrip, clearThumbnailCache } from './components/thumbnail/ThumbnailStrip'
import { PlaybackBar } from './components/controls/PlaybackBar'
import { ExportDialog } from './components/dialogs/ExportDialog'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { usePlayback } from './hooks/usePlayback'
import { useDropTarget } from './hooks/useDropTarget'
import { useImageLoader } from './hooks/useImageLoader'
import { frameCache } from './cache/FrameCache'

export function App() {
  const { theme, chromeHidden, setFullscreen, toggleTheme, frameCount, sequenceInfo, openExportDialog } = useStore()
  const rootRef = useRef<HTMLDivElement>(null)
  const { openFile } = useImageLoader()
  const { isDragOver } = useDropTarget(rootRef as React.RefObject<HTMLElement>)

  useKeyboardShortcuts()
  usePlayback()

  // Sync fullscreen state from main
  useEffect(() => {
    const off = window.api.onMenuEvent('menu:fullscreen', (flag: unknown) => {
      setFullscreen(flag as boolean)
    })
    window.api.getFullscreen().then(setFullscreen)
    return off
  }, [setFullscreen])

  // Wire menu events to store actions
  useEffect(() => {
    const handlers = [
      window.api.onMenuEvent('menu:open-file', async () => {
        const path = await window.api.openFileDialog()
        if (path) openFile(path)
      }),
      window.api.onMenuEvent('menu:open-folder', async () => {
        const folder = await window.api.openFolderDialog()
        if (!folder) return
        const files = await window.api.listDirectory(folder)
        const s = useStore.getState()
        s.setDirectory(folder)
        s.setFileList(files)
        if (files.length > 0) { openFile(files[0].path); s.setSelectedIndex(0) }
      }),
      window.api.onMenuEvent('menu:new-session', () => {
        useStore.getState().resetSession()
        frameCache.clear()
        clearThumbnailCache()
        // Stop any active directory watcher
        const dir = useStore.getState().directoryPath
        if (dir) window.api.stopWatch(dir).catch(() => {})
      }),
      window.api.onMenuEvent('menu:zoom-fit', () => useStore.getState().resetView()),
      window.api.onMenuEvent('menu:zoom-actual', () => useStore.getState().setZoom(1)),
      window.api.onMenuEvent('menu:toggle-theme', toggleTheme),
      window.api.onMenuEvent('menu:toggle-frame-counter', () => useStore.getState().toggleFrameCounter()),
      window.api.onMenuEvent('menu:toggle-thumbnails', () => useStore.getState().toggleThumbnailStrip()),
      window.api.onMenuEvent('menu:play-pause', () => useStore.getState().togglePlay()),
      window.api.onMenuEvent('menu:prev-frame', () => useStore.getState().prevFrame()),
      window.api.onMenuEvent('menu:next-frame', () => useStore.getState().nextFrame()),
      window.api.onMenuEvent('menu:first-frame', () => useStore.getState().firstFrame()),
      window.api.onMenuEvent('menu:last-frame', () => useStore.getState().lastFrame()),
      window.api.onMenuEvent('menu:rotate-cw', () => useStore.getState().rotateCW()),
      window.api.onMenuEvent('menu:rotate-ccw', () => useStore.getState().rotateCCW()),
      window.api.onMenuEvent('menu:mirror-h', () => useStore.getState().toggleMirrorH()),
      window.api.onMenuEvent('menu:mirror-v', () => useStore.getState().toggleMirrorV()),
      window.api.onMenuEvent('menu:export-video', () => useStore.getState().openExportDialog()),
    ]
    return () => { handlers.forEach(off => off()) }
  }, [openFile, toggleTheme, openExportDialog])

  const showPlayback = (frameCount > 1 || !!sequenceInfo) && !chromeHidden

  return (
    <div
      ref={rootRef}
      className={`app-shell${chromeHidden ? ' chrome-hidden' : ''}`}
      data-theme={theme}
    >
      <Toolbar />

      <div className="app-body">
        <div className="viewer-area">
          <ViewerCanvas />
          {showPlayback && <PlaybackBar />}
          <ThumbnailStrip />
        </div>
        <SidePanel />
      </div>

      <StatusHud />

      {isDragOver && (
        <div className="drop-overlay">Drop image to open</div>
      )}

      <ExportDialog />
    </div>
  )
}
