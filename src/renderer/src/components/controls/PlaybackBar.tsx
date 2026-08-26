import React, { useCallback } from 'react'
import { useStore } from '../../store'
import { frameCache } from '../../cache/FrameCache'
import type { DecodedFrameResponse } from '@shared/ipc-types'

const FPS_PRESETS = [1, 12, 24, 25, 30, 60, 120]

export function PlaybackBar() {
  const {
    isPlaying, fps, loopMode, frameIndex, frameCount, sequenceInfo, selectedIndex,
    togglePlay, setFPS, setLoopMode, pause,
  } = useStore()

  // For sequences each "frame" is a different file; track via selectedIndex.
  const isSeq  = !!sequenceInfo
  const total   = isSeq ? sequenceInfo!.frameCount : frameCount
  const current = isSeq ? selectedIndex + 1 : frameIndex + 1

  // Load a specific sequence frame by index
  const loadSeqFrame = useCallback(async (idx: number) => {
    if (!sequenceInfo) return
    const filePath = sequenceInfo.files[idx]
    if (!filePath) return
    let frame: DecodedFrameResponse | undefined = frameCache.get(filePath, 0)
    if (!frame) {
      frame = await window.api.decodeFrame(filePath, 0)
      frameCache.set(filePath, 0, frame)
    }
    useStore.getState().updateCurrentFrame(
      filePath, frame.width, frame.height,
      frame.format, frame.colorSpace, frame.bitDepth, frame.hasAlpha
    )
    useStore.getState().setSelectedIndex(idx)
  }, [sequenceInfo])

  const handleFirst = useCallback(() => {
    pause()
    if (isSeq) loadSeqFrame(0)
    else useStore.getState().firstFrame()
  }, [isSeq, loadSeqFrame, pause])

  const handleLast = useCallback(() => {
    pause()
    if (isSeq) loadSeqFrame(total - 1)
    else useStore.getState().lastFrame()
  }, [isSeq, loadSeqFrame, total, pause])

  const handlePrev = useCallback(() => {
    if (isSeq) {
      const next = Math.max(0, selectedIndex - 1)
      loadSeqFrame(next)
    } else {
      useStore.getState().prevFrame()
      // Ensure frame is in cache
      const idx = useStore.getState().frameIndex
      const fp = useStore.getState().currentFilePath
      if (fp && !frameCache.has(fp, idx)) {
        window.api.decodeFrame(fp, idx).then(r => frameCache.set(fp, idx, r)).catch(() => {})
      }
    }
  }, [isSeq, loadSeqFrame, selectedIndex])

  const handleNext = useCallback(() => {
    if (isSeq) {
      const next = Math.min(total - 1, selectedIndex + 1)
      loadSeqFrame(next)
    } else {
      useStore.getState().nextFrame()
      const idx = useStore.getState().frameIndex
      const fp = useStore.getState().currentFilePath
      if (fp && !frameCache.has(fp, idx)) {
        window.api.decodeFrame(fp, idx).then(r => frameCache.set(fp, idx, r)).catch(() => {})
      }
    }
  }, [isSeq, loadSeqFrame, selectedIndex, total])

  const handleScrub = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const i = parseInt(e.target.value, 10)
    if (isPlaying) pause()
    if (isSeq) {
      loadSeqFrame(i)
    } else {
      useStore.getState().setFrameIndex(i)
      const fp = useStore.getState().currentFilePath
      if (fp && !frameCache.has(fp, i)) {
        window.api.decodeFrame(fp, i).then(r => frameCache.set(fp, i, r)).catch(() => {})
      }
    }
  }, [isPlaying, isSeq, loadSeqFrame, pause])

  const cycleLoop = () => {
    const modes: Array<typeof loopMode> = ['none', 'loop', 'bounce']
    setLoopMode(modes[(modes.indexOf(loopMode) + 1) % modes.length])
  }

  const loopIcon = loopMode === 'none' ? '→' : loopMode === 'loop' ? '↺' : '⇄'

  return (
    <div className="playback-bar">
      <button className="btn icon-btn" title="First frame (Home)" onClick={handleFirst} disabled={current <= 1}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="19" y1="20" x2="9" y2="12"/><line x1="5" y1="19" x2="5" y2="5"/><line x1="9" y1="4" x2="19" y2="12"/>
        </svg>
      </button>

      <button className="btn icon-btn" title="Step back (←)" onClick={handlePrev} disabled={current <= 1 && loopMode === 'none'}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/>
        </svg>
      </button>

      <button className="btn icon-btn" title="Play / Pause (Space)" onClick={togglePlay} style={{ width: 32, height: 28 }}>
        {isPlaying
          ? <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          : <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        }
      </button>

      <button className="btn icon-btn" title="Step forward (→)" onClick={handleNext} disabled={current >= total && loopMode === 'none'}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/>
        </svg>
      </button>

      <button className="btn icon-btn" title="Last frame (End)" onClick={handleLast} disabled={current >= total}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="5" y1="4" x2="15" y2="12"/><line x1="19" y1="5" x2="19" y2="19"/><line x1="15" y1="20" x2="5" y2="12"/>
        </svg>
      </button>

      <button className={`btn${loopMode !== 'none' ? ' active' : ''}`} title={`Loop: ${loopMode}`} onClick={cycleLoop} style={{ fontSize: 14, width: 28, height: 28 }}>
        {loopIcon}
      </button>

      {/* Scrubber */}
      <div className="scrubber-wrap">
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          step={1}
          value={isSeq ? selectedIndex : frameIndex}
          onChange={handleScrub}
          disabled={total <= 1}
          style={{ flex: 1 }}
        />
        <span style={{ fontSize: 11, color: 'var(--text-dim)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
          {current} / {total}
        </span>
      </div>

      {/* FPS */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>FPS</span>
        <select
          value={FPS_PRESETS.includes(fps) ? fps : 'custom'}
          onChange={e => setFPS(parseInt(e.target.value, 10))}
          style={{ fontSize: 11, background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 2px', cursor: 'pointer' }}
        >
          {FPS_PRESETS.map(f => <option key={f} value={f}>{f}</option>)}
          {!FPS_PRESETS.includes(fps) && <option value="custom">{fps}</option>}
        </select>
        <input
          type="range" min={1} max={120} step={1} value={fps}
          onChange={e => setFPS(parseInt(e.target.value, 10))}
          style={{ width: 60 }} title="Playback speed"
        />
      </div>
    </div>
  )
}
