import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import { frameCache } from '../cache/FrameCache'

// How many frames ahead (in the play direction) to decode into the cache.
const PREFETCH_AHEAD = 4

type State = ReturnType<typeof useStore.getState>

export function usePlayback() {
  // Only the playback "session" restarts the RAF loop — everything else is read
  // inside the tick via getState() so there are no stale-closure issues.
  const isPlaying = useStore(s => s.isPlaying)
  const currentFilePath = useStore(s => s.currentFilePath)
  const sequenceInfo = useStore(s => s.sequenceInfo)

  // A stable identity for the current playback session: the sequence (which is
  // stable across its per-frame advances) or the single file. Keying the effect
  // on this instead of currentFilePath prevents the loop from restarting every
  // sequence frame — that restart was resetting bounce direction each frame.
  const sessionKey = sequenceInfo
    ? `seq:${sequenceInfo.directory}/${sequenceInfo.pattern}`
    : currentFilePath

  const rafRef       = useRef<number | null>(null)
  const lastTimeRef  = useRef<number>(0)
  const bounceDirRef = useRef<1 | -1>(1)
  // Frame keys currently being decoded, so background fill never double-requests.
  const inFlightRef  = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!isPlaying || !currentFilePath) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      return
    }

    // currentFilePath is non-null past the guard; capture it as a narrowed string
    // so the nested closures below don't see it widen back to string | null.
    const activeFilePath: string = currentFilePath
    const inFlight = inFlightRef.current

    // Logical index → its (filePath, frameIndex) cache coordinates. For sequences
    // each frame is a separate single-frame file; otherwise it's one multi-frame file.
    const coordsFor = (s: State, idx: number): [string, number] =>
      s.sequenceInfo ? [s.sequenceInfo.files[idx], 0] : [activeFilePath, idx]

    const isCached = (s: State, idx: number): boolean => {
      const [fp, fi] = coordsFor(s, idx)
      return frameCache.has(fp, fi)
    }

    // Background fill: decode a frame into the cache, OFF the display path.
    function requestDecode(filePath: string, frameIdx: number): void {
      if (frameCache.has(filePath, frameIdx)) return
      const k = frameCache.key(filePath, frameIdx)
      if (inFlight.has(k)) return
      inFlight.add(k)
      window.api.decodeFrame(filePath, frameIdx)
        .then(r => frameCache.set(filePath, frameIdx, r))
        .catch(() => {})
        .finally(() => { inFlight.delete(k) })
    }

    // Decode the next PREFETCH_AHEAD frames in the current play direction.
    function fillAhead(s: State, cur: number, total: number): void {
      const dir = bounceDirRef.current
      for (let k = 1; k <= PREFETCH_AHEAD; k++) {
        const idx = cur + dir * k
        if (idx >= 0 && idx < total) {
          const [fp, fi] = coordsFor(s, idx)
          requestDecode(fp, fi)
        }
      }
    }

    // Pure: where does one step land given loop/bounce, without mutating state.
    function computeNext(cur: number, total: number, dir: 1 | -1, loopMode: string):
      { next: number; dir: 1 | -1; stop: boolean } {
      let next = cur + dir
      if (next >= total || next < 0) {
        if (loopMode === 'loop') {
          next = dir > 0 ? 0 : total - 1
        } else if (loopMode === 'bounce') {
          const nd = (dir * -1) as 1 | -1
          return { next: Math.max(0, Math.min(total - 1, cur + nd)), dir: nd, stop: false }
        } else {
          return { next: cur, dir, stop: true }   // loopMode 'none' — stop at the end
        }
      }
      return { next, dir, stop: false }
    }

    // ── RAF tick: display from cache only; never decode on this path ──
    const tick = (now: number) => {
      rafRef.current = requestAnimationFrame(tick)
      const s = useStore.getState()

      const cur   = s.sequenceInfo ? s.selectedIndex : s.frameIndex
      const total = s.sequenceInfo ? s.sequenceInfo.files.length : s.frameCount
      if (total <= 1) return

      // Keep decoding ahead regardless of frame timing (deduped against cache + in-flight).
      fillAhead(s, cur, total)

      const interval = 1000 / Math.max(s.fps, 0.1)
      if (now - lastTimeRef.current < interval) return

      const step = computeNext(cur, total, bounceDirRef.current, s.loopMode)
      if (step.stop) {
        useStore.getState().pause()
        return
      }

      // Hold at the cache frontier: if the target frame isn't decoded yet, wait
      // (ensuring it's being fetched) instead of stuttering past it. We do NOT
      // advance the clock or direction here, so as soon as it lands we display it.
      if (!isCached(s, step.next)) {
        const [fp, fi] = coordsFor(s, step.next)
        requestDecode(fp, fi)
        return
      }

      // Commit: advance direction + display the cached frame.
      bounceDirRef.current = step.dir
      lastTimeRef.current = now
      if (s.sequenceInfo) {
        const path = s.sequenceInfo.files[step.next]
        const frame = frameCache.get(path, 0)!
        // updateCurrentFrame changes currentFilePath → ViewerCanvas re-renders,
        // and preserves zoom/pan/rotation across the frame change.
        useStore.getState().updateCurrentFrame(
          path, frame.width, frame.height,
          frame.format, frame.colorSpace, frame.bitDepth, frame.hasAlpha
        )
        useStore.getState().setSelectedIndex(step.next)
      } else {
        // In-file animation: ViewerCanvas uploads the cached (currentFilePath, frameIndex).
        useStore.getState().setFrameIndex(step.next)
      }
    }

    lastTimeRef.current = performance.now()
    bounceDirRef.current = 1
    inFlight.clear()
    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [isPlaying, sessionKey])  // restart only on play/pause or session change — not per frame
}
