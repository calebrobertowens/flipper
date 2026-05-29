import { useCallback, useRef } from 'react'
import { useStore } from '../store'
import { frameCache } from '../cache/FrameCache'
import { decodeEXR } from '../services/exr-loader'

function dirName(p: string): string {
  const norm = p.replace(/\\/g, '/')
  const i = norm.lastIndexOf('/')
  return i === -1 ? '.' : norm.slice(0, i)
}

export function useImageLoader() {
  const prefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const {
    setCurrentFile, setFrameIndex, setLoading, setLoadError,
    setDirectory, setFileList, setSequence, setMetadata,
    setSelectedIndex, setRecentFiles, setFPS, sequenceInfo, frameCount,
  } = useStore()

  const loadFrame = useCallback(async (filePath: string, frameIndex: number, forceReload = false) => {
    if (!forceReload && frameCache.has(filePath, frameIndex)) {
      return frameCache.get(filePath, frameIndex)
    }
    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
    const result = ext === '.exr'
      ? await decodeEXR(filePath)
      : await window.api.decodeFrame(filePath, frameIndex)
    frameCache.set(filePath, frameIndex, result)
    return result
  }, [])

  const openFile = useCallback(async (filePath: string) => {
    setLoading(true)
    try {
      const frame = await loadFrame(filePath, 0)
      if (!frame) { setLoadError('Failed to decode image'); return }

      setCurrentFile(
        filePath,
        frame.width,
        frame.height,
        frame.frameCount,
        frame.format,
        frame.colorSpace,
        frame.bitDepth,
        frame.hasAlpha
      )
      if (frame.fps !== undefined) setFPS(frame.fps)
      setFrameIndex(0)

      // Add to recent
      window.api.addRecentFile(filePath)
      const recent = await window.api.getRecentFiles()
      setRecentFiles(recent)

      // Scan directory
      const dir = dirName(filePath)
      const files = await window.api.listDirectory(dir)
      setDirectory(dir)
      setFileList(files)

      const idx = files.findIndex(f => f.path === filePath)
      setSelectedIndex(idx)

      // Detect sequence
      const seq = await window.api.scanSequence(dir, filePath)
      setSequence(seq)

      // Load metadata async
      window.api.getMetadata(filePath).then(setMetadata).catch(() => setMetadata(null))

      // Prefetch adjacent frames (sequence) or nothing
      schedulePrefetch(filePath, 0, frame.frameCount)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load image')
    }
  }, [loadFrame, setCurrentFile, setDirectory, setFileList, setFrameIndex, setLoading, setLoadError, setMetadata, setRecentFiles, setSelectedIndex, setSequence])

  const schedulePrefetch = useCallback((filePath: string, frameIndex: number, total: number) => {
    if (prefetchTimerRef.current) clearTimeout(prefetchTimerRef.current)
    prefetchTimerRef.current = setTimeout(() => {
      const indices = [-2, -1, 1, 2]
        .map(d => frameIndex + d)
        .filter(i => i >= 0 && i < total && !frameCache.has(filePath, i))
      for (const i of indices) {
        loadFrame(filePath, i).catch(() => {})
      }
    }, 50)
  }, [loadFrame])

  const navigateToFrame = useCallback(async (filePath: string, frameIndex: number) => {
    setLoading(true)
    try {
      const frame = await loadFrame(filePath, frameIndex)
      if (!frame) { setLoadError('Failed to decode frame'); return }
      setFrameIndex(frameIndex)
      setLoading(false)
      schedulePrefetch(filePath, frameIndex, frame.frameCount)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load frame')
    }
  }, [loadFrame, schedulePrefetch, setFrameIndex, setLoading, setLoadError])

  return { openFile, loadFrame, navigateToFrame, schedulePrefetch }
}
