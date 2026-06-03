import React, { useRef, useEffect, useCallback } from 'react'
import { useStore } from '../../store'
import { WebGLRenderer } from '../../gl/WebGLRenderer'
import { frameCache } from '../../cache/FrameCache'
import { getLoadedLUT } from '../../gl/lutData'
import { ColorPickerTooltip } from './ColorPickerTooltip'
import { FrameCounterOverlay } from './FrameCounterOverlay'

export function ViewerCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef   = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<WebGLRenderer | null>(null)
  const isPanningRef = useRef(false)
  const lastMouseRef = useRef({ x: 0, y: 0 })

  const {
    currentFilePath, frameIndex, imageWidth, imageHeight, isLoading, loadError,
    zoom, panX, panY, rotation, mirrorH, mirrorV,
    channelMode, exposure, gamma, contrast, saturation, temperature, tint, falseColor,
    lut3dEnabled, lut3dMix, lutVersion,
    colorPickerActive, colorPickerPos, colorPickerValue,
    setZoom, setPan, setColorPicker,
  } = useStore()

  // Init WebGL renderer
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    try {
      rendererRef.current = new WebGLRenderer(canvas)
    } catch (e) {
      console.error('WebGL init failed:', e)
    }
    return () => {
      rendererRef.current?.destroy()
      rendererRef.current = null
    }
  }, [])

  // Resize canvas when container changes
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      const canvas = canvasRef.current
      if (!canvas) return
      canvas.width = Math.round(width)
      canvas.height = Math.round(height)
      rendererRef.current?.draw({
        channel: channelMode, exposure, gamma, contrast, saturation, temperature, tint, lut3dEnabled, lut3dMix, falseColor, zoom, panX, panY, rotation, mirrorH, mirrorV
      })
    })
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [channelMode, exposure, gamma, contrast, saturation, temperature, tint, falseColor, zoom, panX, panY, rotation, mirrorH, mirrorV])

  // Upload new frame to GPU when file/frame changes (or clear when unloaded)
  useEffect(() => {
    if (!rendererRef.current) return
    if (!currentFilePath) {
      // Session was cleared — wipe the canvas
      rendererRef.current.clear()
      return
    }
    const cached = frameCache.get(currentFilePath, frameIndex)
    if (cached) {
      rendererRef.current.uploadImage(cached.buffer, cached.width, cached.height, cached.hasAlpha, cached.bitDepth)
      rendererRef.current.draw({
        channel: channelMode, exposure, gamma, contrast, saturation, temperature, tint, lut3dEnabled, lut3dMix, falseColor, zoom, panX, panY, rotation, mirrorH, mirrorV
      })
    }
  }, [currentFilePath, frameIndex])  // eslint-disable-line

  // Redraw when display settings change — only when an image is loaded
  useEffect(() => {
    if (!currentFilePath) return
    rendererRef.current?.draw({
      channel: channelMode, exposure, gamma, contrast, saturation, temperature, tint, lut3dEnabled, lut3dMix, falseColor, zoom, panX, panY, rotation, mirrorH, mirrorV
    })
  }, [currentFilePath, channelMode, exposure, gamma, contrast, saturation, temperature, tint, lut3dEnabled, lut3dMix, falseColor, zoom, panX, panY, rotation, mirrorH, mirrorV])

  // (Re)upload the loaded 3D LUT to the GPU when it changes, then redraw
  useEffect(() => {
    const r = rendererRef.current
    if (!r) return
    const lut = getLoadedLUT()
    if (lut) r.uploadLUT3D(lut.data, lut.size)
    else r.clearLUT3D()
    if (currentFilePath) {
      r.draw({
        channel: channelMode, exposure, gamma, contrast, saturation, temperature, tint, lut3dEnabled, lut3dMix, falseColor, zoom, panX, panY, rotation, mirrorH, mirrorV
      })
    }
  }, [lutVersion])  // eslint-disable-line

  // Mouse wheel zoom
  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas || !imageWidth) return
    const factor = e.deltaY < 0 ? 1.1 : 0.9
    const W = canvas.offsetWidth, H = canvas.offsetHeight
    const effectiveZoom = zoom === 0 ? Math.min(W / imageWidth, H / imageHeight) : zoom
    const newZoom = Math.max(0.02, Math.min(effectiveZoom * factor, 64))
    setZoom(newZoom)
  }, [zoom, imageWidth, imageHeight, setZoom])

  // Pan with middle mouse button or space+drag
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      isPanningRef.current = true
      lastMouseRef.current = { x: e.clientX, y: e.clientY }
      e.preventDefault()
    }
    if (e.button === 0 && colorPickerActive) {
      const canvas = canvasRef.current
      if (!canvas || !rendererRef.current) return
      const rect = canvas.getBoundingClientRect()
      const cx = Math.round(e.clientX - rect.left)
      const cy = Math.round(e.clientY - rect.top)
      const pixel = rendererRef.current.readCanvasPixel(cx, cy)
      setColorPicker(true, { x: e.clientX, y: e.clientY }, pixel)
    }
  }, [colorPickerActive, setColorPicker])

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanningRef.current) return
    const dx = e.clientX - lastMouseRef.current.x
    const dy = e.clientY - lastMouseRef.current.y
    lastMouseRef.current = { x: e.clientX, y: e.clientY }
    setPan(panX + dx, panY + dy)
  }, [panX, panY, setPan])

  const onMouseUp = useCallback(() => {
    isPanningRef.current = false
  }, [])

  // Context: render empty state or loading
  const showEmpty = !currentFilePath && !isLoading
  const isPanning = false  // Could track from ref but we don't re-render for it

  return (
    <div
      ref={wrapRef}
      className={`viewer-canvas-wrap${isPanning ? ' panning' : ''}`}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      onWheel={onWheel}
    >
      <canvas ref={canvasRef} />

      <FrameCounterOverlay />

      {showEmpty && (
        <div className="empty-state">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
          <p>Drop an image here</p>
          <p className="hint">or use File → Open (Ctrl+O)</p>
        </div>
      )}

      {isLoading && (
        <div className="empty-state">
          <p>Loading…</p>
        </div>
      )}

      {loadError && (
        <div className="empty-state">
          <p style={{ color: 'var(--error)' }}>⚠ {loadError}</p>
        </div>
      )}

      {colorPickerActive && colorPickerPos && colorPickerValue && (
        <ColorPickerTooltip
          x={colorPickerPos.x}
          y={colorPickerPos.y}
          value={colorPickerValue}
        />
      )}
    </div>
  )
}
