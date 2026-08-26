import React from 'react'
import { useStore } from '../../store'

export function ColorCorrection() {
  const {
    contrast, saturation, temperature, tint,
    setContrast, setSaturation, setTemperature, setTint, resetColorCorrection,
  } = useStore()

  return (
    <div>
      <div className="section-label">Color</div>

      <div className="slider-row">
        <span className="slider-label" title="Contrast around mid-grey">Contrast</span>
        <input
          type="range"
          min={0} max={2} step={0.01}
          value={contrast}
          onChange={e => setContrast(parseFloat(e.target.value))}
        />
        <span className="slider-value">{contrast.toFixed(2)}</span>
      </div>

      <div className="slider-row">
        <span className="slider-label" title="Saturation (0 = greyscale)">Saturation</span>
        <input
          type="range"
          min={0} max={2} step={0.01}
          value={saturation}
          onChange={e => setSaturation(parseFloat(e.target.value))}
        />
        <span className="slider-value">{saturation.toFixed(2)}</span>
      </div>

      <div className="slider-row">
        <span className="slider-label" title="White balance: warm (+) / cool (−)">Temp</span>
        <input
          type="range"
          min={-1} max={1} step={0.01}
          value={temperature}
          onChange={e => setTemperature(parseFloat(e.target.value))}
        />
        <span className="slider-value">{temperature >= 0 ? '+' : ''}{temperature.toFixed(2)}</span>
      </div>

      <div className="slider-row">
        <span className="slider-label" title="White balance: green (+) / magenta (−)">Tint</span>
        <input
          type="range"
          min={-1} max={1} step={0.01}
          value={tint}
          onChange={e => setTint(parseFloat(e.target.value))}
        />
        <span className="slider-value">{tint >= 0 ? '+' : ''}{tint.toFixed(2)}</span>
      </div>

      <button
        className="btn"
        style={{ fontSize: 11, marginTop: 4 }}
        onClick={resetColorCorrection}
      >
        Reset
      </button>
    </div>
  )
}
