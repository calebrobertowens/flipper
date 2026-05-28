import React from 'react'
import { useStore } from '../../store'

function fileName(p: string): string {
  return p.replace(/\\/g, '/').split('/').pop() ?? p
}

function formatSize(w: number, h: number): string {
  return `${w} × ${h}`
}

function formatZoom(z: number, w: number, h: number): string {
  if (z === 0) {
    return 'Fit'
  }
  return `${Math.round(z * 100)}%`
}

export function StatusHud() {
  const {
    currentFilePath, imageWidth, imageHeight, zoom,
    frameIndex, frameCount, format, colorSpace, bitDepth, sequenceInfo,
  } = useStore()

  if (!currentFilePath) return <div className="status-hud" />

  const name = fileName(currentFilePath)
  const isSeq = !!sequenceInfo
  const frameInfo = (frameCount > 1 || isSeq)
    ? `Frame ${frameIndex + 1} / ${isSeq ? sequenceInfo!.frameCount : frameCount}`
    : null

  return (
    <div className="status-hud">
      <span className="hud-filename" title={currentFilePath}>{name}</span>
      <span className="hud-sep">·</span>
      <span>{formatSize(imageWidth, imageHeight)}</span>
      {format && <><span className="hud-sep">·</span><span>{format.toUpperCase()}</span></>}
      {bitDepth && <><span className="hud-sep">·</span><span>{bitDepth}-bit</span></>}
      {colorSpace && <><span className="hud-sep">·</span><span>{colorSpace}</span></>}
      <span className="hud-sep">·</span>
      <span>{formatZoom(zoom, imageWidth, imageHeight)}</span>
      {frameInfo && <><span className="hud-sep">·</span><span>{frameInfo}</span></>}
    </div>
  )
}
