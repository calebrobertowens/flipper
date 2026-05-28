import React, { useState } from 'react'
import { useStore } from '../../store'

interface SectionProps {
  title: string
  data: Record<string, unknown> | null
}

function MetaSection({ title, data }: SectionProps) {
  const [expanded, setExpanded] = useState(true)
  if (!data || Object.keys(data).length === 0) return null

  return (
    <div className="meta-section">
      <div
        className="meta-section-title"
        style={{ cursor: 'pointer', userSelect: 'none' }}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? '▾' : '▸'} {title}
      </div>
      {expanded && (
        <table className="meta-table">
          <tbody>
            {Object.entries(data).map(([k, v]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>{formatValue(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (Array.isArray(v)) return v.slice(0, 4).map(formatValue).join(', ') + (v.length > 4 ? `… (${v.length})` : '')
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 80)
  return String(v)
}

export function MetadataPanel() {
  const { metadata, currentFilePath } = useStore()

  if (!currentFilePath) {
    return <div style={{ color: 'var(--text-dimmer)', fontSize: 12, textAlign: 'center', paddingTop: 24 }}>No image loaded</div>
  }

  if (!metadata) {
    return <div style={{ color: 'var(--text-dimmer)', fontSize: 12, textAlign: 'center', paddingTop: 24 }}>Loading metadata…</div>
  }

  const hasAny = metadata.exif || metadata.iptc || metadata.xmp

  return (
    <div>
      {metadata.icc && (
        <MetaSection title="ICC Profile" data={metadata.icc as Record<string, unknown>} />
      )}
      <MetaSection title="EXIF" data={metadata.exif} />
      <MetaSection title="IPTC" data={metadata.iptc} />
      <MetaSection title="XMP" data={metadata.xmp} />
      {!hasAny && (
        <div style={{ color: 'var(--text-dimmer)', fontSize: 12, textAlign: 'center', paddingTop: 8 }}>
          No metadata found
        </div>
      )}
    </div>
  )
}
