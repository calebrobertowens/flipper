import React, { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { useImageLoader } from '../../hooks/useImageLoader'

const thumbCache = new Map<string, string>()

export function clearThumbnailCache() { thumbCache.clear() }

export function ThumbnailStrip() {
  const { fileList, selectedIndex, thumbnailStripVisible } = useStore()
  const { openFile } = useImageLoader()
  const stripRef = useRef<HTMLDivElement>(null)
  const [, forceUpdate] = useState(0)

  useEffect(() => {
    // Load visible thumbnails
    const load = async (filePath: string) => {
      if (thumbCache.has(filePath)) return
      thumbCache.set(filePath, '')  // placeholder
      try {
        const result = await window.api.generateThumbnail(filePath, 144)
        if (result?.dataUrl) {
          thumbCache.set(filePath, result.dataUrl)
          forceUpdate(n => n + 1)
        }
      } catch {}
    }

    // Load thumbnails around selected index
    const visible = fileList.slice(Math.max(0, selectedIndex - 10), selectedIndex + 20)
    visible.forEach(f => load(f.path))
  }, [fileList, selectedIndex])

  // Scroll selected thumbnail into view
  useEffect(() => {
    const el = stripRef.current?.querySelector(`[data-idx="${selectedIndex}"]`)
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [selectedIndex])

  if (!thumbnailStripVisible || fileList.length === 0) return null

  return (
    <div className="thumbnail-strip" ref={stripRef}>
      {fileList.map((file, idx) => {
        const dataUrl = thumbCache.get(file.path)
        return (
          <div
            key={file.path}
            data-idx={idx}
            className={`thumbnail-item${idx === selectedIndex ? ' active' : ''}`}
            title={file.name}
            onClick={() => {
              useStore.getState().setSelectedIndex(idx)
              openFile(file.path)
            }}
          >
            {dataUrl
              ? <img src={dataUrl} alt={file.name} draggable={false} />
              : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.3">
                  <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                </svg>
            }
          </div>
        )
      })}
    </div>
  )
}
