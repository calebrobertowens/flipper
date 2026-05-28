import React from 'react'
import { useStore } from '../../store'

export function ExposureGamma() {
  const { exposure, gamma, setExposure, setGamma } = useStore()

  return (
    <div>
      <div className="section-label">Display</div>

      <div className="slider-row">
        <span className="slider-label" title="Exposure offset in stops">Exposure</span>
        <input
          type="range"
          min={-10} max={10} step={0.1}
          value={exposure}
          onChange={e => setExposure(parseFloat(e.target.value))}
        />
        <span className="slider-value">{exposure >= 0 ? '+' : ''}{exposure.toFixed(1)}</span>
      </div>

      <div className="slider-row">
        <span className="slider-label" title="Display gamma curve">Gamma</span>
        <input
          type="range"
          min={0.1} max={4} step={0.05}
          value={gamma}
          onChange={e => setGamma(parseFloat(e.target.value))}
        />
        <span className="slider-value">{gamma.toFixed(2)}</span>
      </div>

      <button
        className="btn"
        style={{ fontSize: 11, marginTop: 4 }}
        onClick={() => { setExposure(0); setGamma(1) }}
      >
        Reset
      </button>
    </div>
  )
}
