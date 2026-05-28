import React from 'react'

interface Props {
  x: number
  y: number
  value: { r: number; g: number; b: number; a: number }
}

function toHex(v: number): string { return v.toString(16).padStart(2, '0').toUpperCase() }

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + 6) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
  }
  const s = max === 0 ? 0 : d / max
  return [Math.round(h), Math.round(s * 100), Math.round(max * 100)]
}

export function ColorPickerTooltip({ x, y, value }: Props) {
  const { r, g, b, a } = value
  const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`
  const [h, s, v] = rgbToHsv(r, g, b)
  const swatchColor = `rgb(${r},${g},${b})`

  // Position tooltip so it doesn't go off screen
  const style: React.CSSProperties = {
    left: x + 16,
    top: y,
    transform: x > window.innerWidth - 200 ? 'translateX(-110%)' : undefined,
  }

  return (
    <div className="color-picker-tooltip" style={style}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
        <span className="color-swatch" style={{ background: swatchColor }} />
        <span style={{ fontWeight: 600 }}>{hex}</span>
      </div>
      <div className="color-row"><span>RGBA</span><span>{r}, {g}, {b}, {Math.round(a / 2.55)}%</span></div>
      <div className="color-row"><span>HSV</span><span>{h}°, {s}%, {v}%</span></div>
      <div className="color-row"><span>Float</span><span>{(r/255).toFixed(3)}, {(g/255).toFixed(3)}, {(b/255).toFixed(3)}</span></div>
    </div>
  )
}
