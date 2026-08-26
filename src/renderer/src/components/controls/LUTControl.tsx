import React, { useState } from 'react'
import { useStore } from '../../store'
import { setLoadedLUT } from '../../gl/lutData'

function baseName(p: string): string {
  return p.split(/[\\/]/).pop() ?? p
}

export function LUTControl() {
  const { lutName, lut3dEnabled, lut3dMix, setLUT, clearLUT, toggleLUTEnabled, setLUTMix } = useStore()
  const [error, setError] = useState<string | null>(null)

  const onLoad = async (): Promise<void> => {
    setError(null)
    const path = await window.api.openLUTDialog()
    if (!path) return
    try {
      const lut = await window.api.loadLUT(path)
      setLoadedLUT(lut)
      setLUT(lut.title || baseName(path))
    } catch (e) {
      setLoadedLUT(null)
      clearLUT()
      setError((e as Error).message)
    }
  }

  const onClear = (): void => {
    setError(null)
    setLoadedLUT(null)
    clearLUT()
  }

  return (
    <div>
      <div className="section-label">LUT</div>

      {lutName ? (
        <>
          <div className="slider-row">
            <input
              type="checkbox"
              checked={lut3dEnabled}
              onChange={toggleLUTEnabled}
              title="Enable / bypass the loaded LUT"
            />
            <span className="slider-label" title={lutName} style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lutName}</span>
          </div>

          <div className="slider-row">
            <span className="slider-label" title="Blend between original and LUT result">Intensity</span>
            <input
              type="range"
              min={0} max={1} step={0.01}
              value={lut3dMix}
              disabled={!lut3dEnabled}
              onChange={e => setLUTMix(parseFloat(e.target.value))}
            />
            <span className="slider-value">{Math.round(lut3dMix * 100)}%</span>
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <button className="btn" style={{ fontSize: 11, flex: 1 }} onClick={onLoad}>Replace…</button>
            <button className="btn" style={{ fontSize: 11, flex: 1 }} onClick={onClear}>Remove</button>
          </div>
        </>
      ) : (
        <button className="btn" style={{ fontSize: 11 }} onClick={onLoad}>Load .cube LUT…</button>
      )}

      {error && (
        <div style={{ color: 'var(--error)', fontSize: 11, marginTop: 6 }}>⚠ {error}</div>
      )}
    </div>
  )
}
