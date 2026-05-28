import React, { useState, useEffect, useRef } from 'react'
import { useStore } from '../../store'
import type { ExportVideoRequest, EncoderPreset } from '@shared/ipc-types'

// ── Quality presets ──────────────────────────────────────
const QUALITY_PRESETS = [
  { label: 'Draft',    crf: 32, description: 'Fast encode, smaller file' },
  { label: 'Standard', crf: 23, description: 'Good quality, balanced size' },
  { label: 'High',     crf: 18, description: 'Excellent quality' },
  { label: 'Best',     crf: 15, description: 'Near-lossless, large file' },
]

const ENCODER_PRESETS: { value: EncoderPreset; label: string }[] = [
  { value: 'ultrafast', label: 'Ultra Fast (draft)' },
  { value: 'fast',      label: 'Fast' },
  { value: 'medium',    label: 'Medium (default)' },
  { value: 'slow',      label: 'Slow (better compression)' },
]

export function ExportDialog() {
  const {
    exportDialogOpen, isExporting, exportProgress,
    closeExportDialog, setExporting, setExportProgress,
    fps: storeFps, sequenceInfo, currentFilePath, frameCount,
  } = useStore()

  const [outputPath, setOutputPath] = useState('')
  const [fps, setFps] = useState(storeFps)
  const [crf, setCrf] = useState(23)
  const [qualityPreset, setQualityPreset] = useState(1)   // index into QUALITY_PRESETS
  const [encoderPreset, setEncoderPreset] = useState<EncoderPreset>('medium')
  const [error, setError] = useState<string | null>(null)

  const unsubRef = useRef<(() => void) | null>(null)

  // Reset form when dialog opens
  useEffect(() => {
    if (exportDialogOpen) {
      setFps(storeFps)
      setCrf(23)
      setQualityPreset(1)
      setEncoderPreset('medium')
      setOutputPath('')
      setError(null)
    }
  }, [exportDialogOpen, storeFps])

  // Subscribe to progress events while dialog is open
  useEffect(() => {
    if (!exportDialogOpen) return
    unsubRef.current = window.api.onExportProgress((p) => {
      setExportProgress(p)
      if (p.stage === 'done' || p.stage === 'cancelled') {
        setExporting(false)
      }
      if (p.stage === 'error') {
        setExporting(false)
        setError(p.error ?? 'Unknown error')
      }
    })
    return () => {
      unsubRef.current?.()
      unsubRef.current = null
    }
  }, [exportDialogOpen, setExporting, setExportProgress])

  if (!exportDialogOpen) return null

  // ── Collect frame list ──────────────────────────────────
  function buildFramePaths(): ExportVideoRequest['framePaths'] | null {
    if (sequenceInfo) {
      return sequenceInfo.files.map(f => ({ filePath: f, frameIndex: 0 }))
    }
    if (currentFilePath && frameCount > 1) {
      return Array.from({ length: frameCount }, (_, i) => ({
        filePath: currentFilePath,
        frameIndex: i,
      }))
    }
    if (currentFilePath) {
      return [{ filePath: currentFilePath, frameIndex: 0 }]
    }
    return null
  }

  const framePaths = buildFramePaths()
  const totalFrames = framePaths?.length ?? 0

  // ── Browse for output path ──────────────────────────────
  const browse = async () => {
    const result = await window.api.showSaveDialog({
      title: 'Export QuickTime Movie',
      defaultPath: 'export.mov',
      filters: [{ name: 'QuickTime Movie', extensions: ['mov'] }],
    })
    if (result) setOutputPath(result)
  }

  // ── Apply quality preset ────────────────────────────────
  const applyQualityPreset = (idx: number) => {
    setQualityPreset(idx)
    setCrf(QUALITY_PRESETS[idx].crf)
  }

  // ── Start export ─────────────────────────────────────────
  const startExport = async () => {
    if (!framePaths || framePaths.length === 0) {
      setError('No frames to export.')
      return
    }
    if (!outputPath) {
      setError('Choose an output path first.')
      return
    }
    setError(null)
    setExporting(true)
    setExportProgress({ stage: 'encoding', framesProcessed: 0, totalFrames, percent: 0, message: 'Starting…' })

    const request: ExportVideoRequest = {
      sourceType: sequenceInfo ? 'sequence' : 'animated',
      framePaths,
      outputPath,
      fps,
      crf,
      preset: encoderPreset,
    }

    const result = await window.api.exportVideo(request)
    if (!result.ok) {
      setExporting(false)
      setError(result.error ?? 'Export failed')
    }
  }

  const cancel = async () => {
    await window.api.cancelExport()
  }

  const isDone = exportProgress?.stage === 'done'
  const isCancelled = exportProgress?.stage === 'cancelled'

  return (
    <div className="dialog-overlay" onClick={(e) => { if (e.target === e.currentTarget && !isExporting) closeExportDialog() }}>
      <div className="dialog-box" style={{ width: 480 }}>
        <div className="dialog-header">
          <span>Export as QuickTime Movie</span>
          {!isExporting && (
            <button className="btn icon-btn dialog-close" onClick={closeExportDialog} title="Close">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>

        <div className="dialog-body">
          {/* Source summary */}
          <div className="dialog-info-row">
            <span className="dialog-info-label">Source</span>
            <span className="dialog-info-value">
              {sequenceInfo
                ? `Sequence · ${totalFrames} files`
                : frameCount > 1
                  ? `Animated · ${totalFrames} frames`
                  : `Still image · 1 frame`}
            </span>
          </div>

          {/* Output path */}
          <div className="dialog-field">
            <label className="dialog-label">Output File</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="dialog-input"
                value={outputPath}
                onChange={e => setOutputPath(e.target.value)}
                placeholder="Click Browse to choose…"
                readOnly
                style={{ flex: 1, cursor: 'default' }}
              />
              <button className="btn" onClick={browse} disabled={isExporting}>Browse…</button>
            </div>
          </div>

          {/* Frame rate */}
          <div className="dialog-field">
            <label className="dialog-label">Frame Rate (fps)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="range" min="1" max="120" step="1"
                value={fps}
                onChange={e => setFps(Number(e.target.value))}
                disabled={isExporting}
                style={{ flex: 1 }}
              />
              <span style={{ width: 36, textAlign: 'right', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{fps}</span>
            </div>
          </div>

          {/* Quality */}
          <div className="dialog-field">
            <label className="dialog-label">Quality</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 4, marginBottom: 8 }}>
              {QUALITY_PRESETS.map((q, i) => (
                <button
                  key={q.label}
                  className={`channel-btn${qualityPreset === i ? ' active' : ''}`}
                  onClick={() => applyQualityPreset(i)}
                  disabled={isExporting}
                  title={q.description}
                  style={{ fontSize: 11 }}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 11, color: 'var(--text-dim)', width: 60 }}>CRF {crf}</span>
              <input
                type="range" min="0" max="51" step="1"
                value={crf}
                onChange={e => { setCrf(Number(e.target.value)); setQualityPreset(-1) }}
                disabled={isExporting}
                style={{ flex: 1 }}
              />
              <span style={{ fontSize: 10, color: 'var(--text-dimmer)', width: 60, textAlign: 'right' }}>
                {crf <= 18 ? 'Excellent' : crf <= 23 ? 'Good' : crf <= 28 ? 'OK' : 'Draft'}
              </span>
            </div>
          </div>

          {/* Encoder preset */}
          <div className="dialog-field">
            <label className="dialog-label">Encoding Speed</label>
            <select
              className="dialog-select"
              value={encoderPreset}
              onChange={e => setEncoderPreset(e.target.value as EncoderPreset)}
              disabled={isExporting}
            >
              {ENCODER_PRESETS.map(p => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>

          {/* Progress */}
          {(isExporting || isDone || isCancelled) && exportProgress && (
            <div className="dialog-progress-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                  {isDone ? '✓ Export complete' : isCancelled ? '✕ Cancelled' : exportProgress.message}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-dim)', fontVariantNumeric: 'tabular-nums' }}>
                  {exportProgress.framesProcessed} / {exportProgress.totalFrames}
                </span>
              </div>
              <div className="dialog-progress-bar">
                <div
                  className="dialog-progress-fill"
                  style={{
                    width: `${exportProgress.percent}%`,
                    background: isDone ? 'var(--success)' : isCancelled ? 'var(--text-dimmer)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 8 }}>⚠ {error}</div>
          )}
        </div>

        <div className="dialog-footer">
          {isExporting ? (
            <button className="btn" onClick={cancel} style={{ color: 'var(--error)' }}>Cancel Export</button>
          ) : isDone || isCancelled ? (
            <button className="btn" onClick={closeExportDialog}>Close</button>
          ) : (
            <>
              <button className="btn" onClick={closeExportDialog}>Cancel</button>
              <button
                className="btn"
                onClick={startExport}
                disabled={!outputPath || totalFrames === 0}
                style={{ background: 'var(--accent)', color: '#fff', border: 'none' }}
              >
                Export
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
