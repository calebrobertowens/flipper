import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import { frameCache } from '../cache/FrameCache'

export function usePlayback() {
  // Only these two values restart the RAF loop — everything else is read
  // inside the tick via getState() so there are no stale-closure issues.
  const isPlaying = useStore(s => s.isPlaying)
  const currentFilePath = useStore(s => s.currentFilePath)

  const rafRef      = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)
  const busyRef     = useRef(false)     // prevent concurrent async loads
  const bounceDirRef = useRef<1 | -1>(1)

  useEffect(() => {
    if (!isPlaying || !currentFilePath) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      return
    }

    // ── helpers ──────────────────────────────────────────────
    async function fetchFrame(filePath: string, frameIdx: number) {
      if (frameCache.has(filePath, frameIdx)) {
        return frameCache.get(filePath, frameIdx)!
      }
      const result = await window.api.decodeFrame(filePath, frameIdx)
      frameCache.set(filePath, frameIdx, result)
      return result
    }

    function prefetchAround(files: string[], idx: number) {
      for (const d of [1, 2, -1]) {
        const pi = idx + d
        if (pi >= 0 && pi < files.length && !frameCache.has(files[pi], 0)) {
          window.api.decodeFrame(files[pi], 0)
            .then(r => frameCache.set(files[pi], 0, r))
            .catch(() => {})
        }
      }
    }

    // ── advance one step ─────────────────────────────────────
    async function advance() {
      const s = useStore.getState()

      if (s.sequenceInfo) {
        // ── Sequence playback ─────────────────────────────────
        const { files } = s.sequenceInfo
        const cur = s.selectedIndex   // current position in sequence
        let next = cur + bounceDirRef.current

        // Handle end of sequence
        if (next >= files.length || next < 0) {
          if (s.loopMode === 'loop') {
            next = bounceDirRef.current > 0 ? 0 : files.length - 1
          } else if (s.loopMode === 'bounce') {
            bounceDirRef.current = (bounceDirRef.current * -1) as 1 | -1
            next = cur + bounceDirRef.current
            next = Math.max(0, Math.min(files.length - 1, next))
          } else {
            // loopMode === 'none' — stop
            useStore.getState().pause()
            return
          }
        }

        try {
          const frame = await fetchFrame(files[next], 0)
          // updateCurrentFrame changes currentFilePath → ViewerCanvas re-renders
          useStore.getState().updateCurrentFrame(
            files[next], frame.width, frame.height,
            frame.format, frame.colorSpace, frame.bitDepth, frame.hasAlpha
          )
          useStore.getState().setSelectedIndex(next)
          prefetchAround(files, next)
        } catch {
          // skip bad frames silently
        }
      } else {
        // ── In-file animation (GIF / WebP / multi-page TIFF) ─
        const total = s.frameCount
        if (total <= 1) return

        let next = s.frameIndex + bounceDirRef.current

        if (next >= total || next < 0) {
          if (s.loopMode === 'loop') {
            next = bounceDirRef.current > 0 ? 0 : total - 1
          } else if (s.loopMode === 'bounce') {
            bounceDirRef.current = (bounceDirRef.current * -1) as 1 | -1
            next = s.frameIndex + bounceDirRef.current
            next = Math.max(0, Math.min(total - 1, next))
          } else {
            useStore.getState().pause()
            return
          }
        }

        try {
          await fetchFrame(currentFilePath, next)
          useStore.getState().setFrameIndex(next)
        } catch {
          // skip
        }
      }
    }

    // ── RAF tick ─────────────────────────────────────────────
    const tick = (now: number) => {
      rafRef.current = requestAnimationFrame(tick)  // schedule next before any async work

      const fps = useStore.getState().fps
      const interval = 1000 / Math.max(fps, 0.1)

      if (now - lastTimeRef.current >= interval && !busyRef.current) {
        lastTimeRef.current = now
        busyRef.current = true
        advance().finally(() => { busyRef.current = false })
      }
    }

    lastTimeRef.current = performance.now()
    bounceDirRef.current = 1
    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [isPlaying, currentFilePath])  // minimal deps — everything else read via getState()
}
