import { useEffect } from 'react'
import { useStore } from '../store'
import { useImageLoader } from './useImageLoader'
import { frameCache } from '../cache/FrameCache'

export function useKeyboardShortcuts() {
  const store = useStore()
  const { openFile } = useImageLoader()

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't intercept when typing in inputs
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      const { currentFilePath, frameCount, sequenceInfo, fileList, selectedIndex } = store

      switch (e.key) {
        case ' ':
          e.preventDefault()
          if (frameCount > 1 || sequenceInfo) store.togglePlay()
          break
        case 'ArrowLeft':
          e.preventDefault()
          if (store.isPlaying) { store.pause(); break }
          if (e.ctrlKey) {
            // Navigate to previous file in folder
            if (selectedIndex > 0) openFile(fileList[selectedIndex - 1].path)
          } else if (sequenceInfo) {
            // Step back one sequence frame
            const prev = Math.max(0, selectedIndex - 1)
            if (prev !== selectedIndex) {
              const fp = sequenceInfo.files[prev]
              window.api.decodeFrame(fp, 0).then(r => {
                frameCache.set(fp, 0, r)
                useStore.getState().updateCurrentFrame(fp, r.width, r.height, r.format, r.colorSpace, r.bitDepth, r.hasAlpha)
                useStore.getState().setSelectedIndex(prev)
              }).catch(() => {})
            }
          } else {
            store.prevFrame()
            const idx = useStore.getState().frameIndex
            if (currentFilePath && !frameCache.has(currentFilePath, idx)) {
              window.api.decodeFrame(currentFilePath, idx).then(r => frameCache.set(currentFilePath!, idx, r)).catch(() => {})
            }
          }
          break
        case 'ArrowRight':
          e.preventDefault()
          if (store.isPlaying) { store.pause(); break }
          if (e.ctrlKey) {
            if (selectedIndex < fileList.length - 1) openFile(fileList[selectedIndex + 1].path)
          } else if (sequenceInfo) {
            const next = Math.min(sequenceInfo.frameCount - 1, selectedIndex + 1)
            if (next !== selectedIndex) {
              const fp = sequenceInfo.files[next]
              window.api.decodeFrame(fp, 0).then(r => {
                frameCache.set(fp, 0, r)
                useStore.getState().updateCurrentFrame(fp, r.width, r.height, r.format, r.colorSpace, r.bitDepth, r.hasAlpha)
                useStore.getState().setSelectedIndex(next)
              }).catch(() => {})
            }
          } else {
            store.nextFrame()
            const idx = useStore.getState().frameIndex
            if (currentFilePath && !frameCache.has(currentFilePath, idx)) {
              window.api.decodeFrame(currentFilePath, idx).then(r => frameCache.set(currentFilePath!, idx, r)).catch(() => {})
            }
          }
          break
        case 'Home':
          e.preventDefault()
          store.firstFrame()
          break
        case 'End':
          e.preventDefault()
          store.lastFrame()
          break
        case 'F11':
          e.preventDefault()
          window.api.setFullscreen(!store.fullscreen)
          break
        case 'Tab':
          if (!e.ctrlKey && !e.shiftKey) {
            e.preventDefault()
            store.toggleChromeHidden()
          }
          break
        case '0':
          if (e.ctrlKey) { e.preventDefault(); store.resetView() }
          break
        case '1':
          if (e.ctrlKey) { e.preventDefault(); store.setZoom(1) }
          break
        case '+':
        case '=':
          if (!e.ctrlKey) { store.setZoom(Math.min((store.zoom || 1) * 1.25, 32)) }
          break
        case '-':
          if (!e.ctrlKey) { store.setZoom(Math.max((store.zoom || 1) / 1.25, 0.02)) }
          break
        case 'c':
        case 'C':
          if (!e.ctrlKey) store.setColorPicker(!store.colorPickerActive)
          break
        case 'f':
        case 'F':
          if (!e.ctrlKey) { e.preventDefault(); store.toggleFrameCounter() }
          break
        case 't':
        case 'T':
          if (!e.ctrlKey) { e.preventDefault(); store.toggleThumbnailStrip() }
          break
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [store, openFile])
}
