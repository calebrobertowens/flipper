import React from 'react'
import { useStore } from '../../store'

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value == null || value === '') return null
  return (
    <tr>
      <td>{label}</td>
      <td>{String(value)}</td>
    </tr>
  )
}

export function FileInfoPanel() {
  const { currentFilePath, imageWidth, imageHeight, format, colorSpace, bitDepth, hasAlpha, frameCount, sequenceInfo, fileList, selectedIndex } = useStore()

  if (!currentFilePath) return null

  const file = fileList[selectedIndex]
  const name = currentFilePath.replace(/\\/g, '/').split('/').pop() ?? currentFilePath
  const sizeStr = file ? formatBytes(file.size) : '—'

  return (
    <div>
      <div className="section-label">File</div>
      <table className="meta-table">
        <tbody>
          <Row label="Name" value={name} />
          <Row label="Path" value={currentFilePath} />
          <Row label="Size" value={sizeStr} />
          <Row label="Format" value={format?.toUpperCase()} />
        </tbody>
      </table>

      <div className="section-label" style={{ marginTop: 10 }}>Image</div>
      <table className="meta-table">
        <tbody>
          <Row label="Dimensions" value={`${imageWidth} × ${imageHeight}`} />
          <Row label="Bit Depth" value={bitDepth ? `${bitDepth}-bit` : null} />
          <Row label="Color Space" value={colorSpace} />
          <Row label="Alpha" value={hasAlpha ? 'Yes' : 'No'} />
          <Row label="Frames" value={sequenceInfo ? `${sequenceInfo.frameCount} (sequence)` : frameCount > 1 ? frameCount : null} />
          {sequenceInfo && <Row label="Pattern" value={sequenceInfo.pattern} />}
        </tbody>
      </table>
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
