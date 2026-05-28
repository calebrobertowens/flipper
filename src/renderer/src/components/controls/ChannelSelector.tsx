import React from 'react'
import { useStore } from '../../store'
import type { ChannelMode } from '../../gl/WebGLRenderer'

const CHANNELS: { mode: ChannelMode; label: string; title: string }[] = [
  { mode: 'rgb',  label: 'RGB',  title: 'RGB composite' },
  { mode: 'r',    label: 'R',    title: 'Red channel (grayscale)' },
  { mode: 'g',    label: 'G',    title: 'Green channel (grayscale)' },
  { mode: 'b',    label: 'B',    title: 'Blue channel (grayscale)' },
  { mode: 'a',    label: 'A',    title: 'Alpha channel (grayscale)' },
  { mode: 'rgba', label: 'RGBA', title: 'RGBA with checkerboard alpha' },
  { mode: 'lum',  label: 'Lum',  title: 'Luminance (0.2126R + 0.7152G + 0.0722B)' },
  { mode: 'hue',  label: 'Hue',  title: 'HSV Hue component' },
  { mode: 'sat',  label: 'Sat',  title: 'HSV Saturation component' },
  { mode: 'val',  label: 'Val',  title: 'HSV Value component' },
]

export function ChannelSelector() {
  const { channelMode, setChannel, falseColor, toggleFalseColor } = useStore()

  return (
    <div>
      <div className="section-label">Channel</div>
      <div className="channel-grid">
        {CHANNELS.map(ch => (
          <button
            key={ch.mode}
            className={`channel-btn${channelMode === ch.mode ? ' active' : ''}`}
            title={ch.title}
            onClick={() => setChannel(ch.mode)}
          >
            {ch.label}
          </button>
        ))}
      </div>
      <button
        className={`btn${falseColor ? ' active' : ''}`}
        style={{ width: '100%', justifyContent: 'center', fontSize: 11 }}
        onClick={toggleFalseColor}
        title="False color / heatmap LUT overlay"
      >
        🌡 False Color
      </button>
    </div>
  )
}
