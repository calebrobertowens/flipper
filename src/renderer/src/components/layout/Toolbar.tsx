import React from 'react'
import { useStore } from '../../store'
import { useImageLoader } from '../../hooks/useImageLoader'
import { frameCache } from '../../cache/FrameCache'
import { clearThumbnailCache } from '../thumbnail/ThumbnailStrip'

export function Toolbar() {
  const store = useStore()
  const { openFile } = useImageLoader()

  const handleOpenFile = async () => {
    const path = await window.api.openFileDialog()
    if (path) openFile(path)
  }

  const handleOpenFolder = async () => {
    const folder = await window.api.openFolderDialog()
    if (!folder) return
    const files = await window.api.listDirectory(folder)
    store.setDirectory(folder)
    store.setFileList(files)
    if (files.length > 0) {
      openFile(files[0].path)
      store.setSelectedIndex(0)
    }
  }

  const { currentFilePath, selectedIndex, fileList } = store

  const prevFile = () => {
    if (selectedIndex > 0) {
      store.setSelectedIndex(selectedIndex - 1)
      openFile(fileList[selectedIndex - 1].path)
    }
  }
  const nextFile = () => {
    if (selectedIndex < fileList.length - 1) {
      store.setSelectedIndex(selectedIndex + 1)
      openFile(fileList[selectedIndex + 1].path)
    }
  }

  return (
    <div className="toolbar">
      <div className="toolbar-group">
        <button className="btn icon-btn" title="Open File (Ctrl+O)" onClick={handleOpenFile}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
        </button>
        <button className="btn icon-btn" title="Open Folder (Ctrl+Shift+O)" onClick={handleOpenFolder}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
          </svg>
        </button>
        <button
          className="btn icon-btn"
          title="New Session — unload all images (Ctrl+W)"
          disabled={!currentFilePath}
          onClick={() => {
            store.resetSession()
            frameCache.clear()
            clearThumbnailCache()
          }}
        >
          {/* X / close icon */}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <div className="toolbar-sep" />

      <div className="toolbar-group">
        <button className="btn icon-btn" title="Previous Image (←)" onClick={prevFile} disabled={!currentFilePath || selectedIndex <= 0}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <button className="btn icon-btn" title="Next Image (→)" onClick={nextFile} disabled={!currentFilePath || selectedIndex >= fileList.length - 1}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </button>
      </div>

      <div className="toolbar-sep" />

      {/* Zoom controls */}
      <div className="toolbar-group">
        <button className="btn" title="Fit to window (Ctrl+0)" onClick={() => store.resetView()} style={{ fontSize: 11 }}>
          Fit
        </button>
        <button className="btn" title="Actual size (Ctrl+1)" onClick={() => store.setZoom(1)} style={{ fontSize: 11 }}>
          1:1
        </button>
        <button className="btn icon-btn" title="Zoom in (+)" onClick={() => store.setZoom(Math.min((store.zoom || 1) * 1.25, 64))}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>
          </svg>
        </button>
        <button className="btn icon-btn" title="Zoom out (-)" onClick={() => store.setZoom(Math.max((store.zoom || 1) / 1.25, 0.02))}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>
          </svg>
        </button>
      </div>

      <div className="toolbar-sep" />

      {/* Transform */}
      <div className="toolbar-group">
        <button className="btn icon-btn" title="Rotate CCW" onClick={store.rotateCCW}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.65"/>
          </svg>
        </button>
        <button className="btn icon-btn" title="Rotate CW" onClick={store.rotateCW}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-.49-4.65"/>
          </svg>
        </button>
        <button className={`btn icon-btn${store.mirrorH ? ' active' : ''}`} title="Mirror Horizontal" onClick={store.toggleMirrorH}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="2" x2="12" y2="22"/><path d="M2 12 12 2v20L2 12z"/>
          </svg>
        </button>
        <button className={`btn icon-btn${store.mirrorV ? ' active' : ''}`} title="Mirror Vertical" onClick={store.toggleMirrorV}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2 2 12h20L12 2z"/>
          </svg>
        </button>
      </div>

      <div className="toolbar-sep" />

      {/* Color picker */}
      <button
        className={`btn icon-btn${store.colorPickerActive ? ' active' : ''}`}
        title="Color Picker (C)"
        onClick={() => store.setColorPicker(!store.colorPickerActive)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
      </button>

      <div className="toolbar-sep" />

      {/* Export video */}
      <button
        className="btn icon-btn"
        title="Export as QuickTime Movie (Ctrl+E)"
        disabled={!currentFilePath}
        onClick={store.openExportDialog}
      >
        {/* Film strip / export icon */}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="2"/>
          <line x1="7" y1="2" x2="7" y2="22"/>
          <line x1="17" y1="2" x2="17" y2="22"/>
          <line x1="2" y1="7" x2="7" y2="7"/>
          <line x1="17" y1="7" x2="22" y2="7"/>
          <line x1="2" y1="12" x2="22" y2="12"/>
          <line x1="2" y1="17" x2="7" y2="17"/>
          <line x1="17" y1="17" x2="22" y2="17"/>
        </svg>
      </button>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Theme toggle */}
      <button className="btn icon-btn" title="Toggle theme" onClick={store.toggleTheme}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          {store.theme === 'dark'
            ? <><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></>
            : <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          }
        </svg>
      </button>

      {/* Thumbnail strip toggle */}
      <button
        className={`btn icon-btn${store.thumbnailStripVisible ? ' active' : ''}`}
        title="Toggle thumbnail strip (T)"
        onClick={store.toggleThumbnailStrip}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="16" x2="21" y2="16"/>
        </svg>
      </button>

      {/* Side panel toggle */}
      <button className="btn icon-btn" title="Toggle info panel" onClick={store.toggleSidePanel}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2"/><line x1="15" y1="3" x2="15" y2="21"/>
        </svg>
      </button>
    </div>
  )
}
