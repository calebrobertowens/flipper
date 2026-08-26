import React from 'react'
import { useStore } from '../../store'

/**
 * Large always-visible frame counter burned over the top-right of the viewer.
 * Toggle with the "F" key (see useKeyboardShortcuts) or View menu.
 * Only shown for multi-frame content (sequences or animated/multi-page files).
 */
export function FrameCounterOverlay() {
  const { frameCounterVisible, currentFilePath, frameIndex, frameCount, sequenceInfo, selectedIndex } = useStore()

  if (!frameCounterVisible || !currentFilePath) return null

  // Sequences advance via selectedIndex (one file per frame); in-file animation uses frameIndex.
  const isSeq = !!sequenceInfo
  const total = isSeq ? sequenceInfo!.frameCount : frameCount
  if (total <= 1) return null

  const current = isSeq ? selectedIndex + 1 : frameIndex + 1
  const pad = Math.max(4, String(total).length)
  const fmt = (n: number) => String(Math.max(0, n)).padStart(pad, '0')

  return (
    <div className="frame-counter-overlay" aria-hidden="true">
      <span className="frame-counter-current">{fmt(current)}</span>
      <span className="frame-counter-total">/ {fmt(total)}</span>
    </div>
  )
}
