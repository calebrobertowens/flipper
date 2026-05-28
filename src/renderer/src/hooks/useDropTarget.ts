import { useEffect, useRef, useState } from 'react'
import { useImageLoader } from './useImageLoader'
import { isSupportedFormat } from '@shared/formats'

export function useDropTarget(el: React.RefObject<HTMLElement | null>) {
  const [isDragOver, setIsDragOver] = useState(false)
  const { openFile } = useImageLoader()
  const counterRef = useRef(0)

  useEffect(() => {
    const elem = el.current
    if (!elem) return

    const onDragEnter = (e: DragEvent) => {
      e.preventDefault()
      counterRef.current++
      setIsDragOver(true)
    }
    const onDragLeave = () => {
      counterRef.current--
      if (counterRef.current <= 0) { counterRef.current = 0; setIsDragOver(false) }
    }
    const onDragOver = (e: DragEvent) => { e.preventDefault() }
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      counterRef.current = 0
      setIsDragOver(false)
      const file = e.dataTransfer?.files[0]
      if (file && isSupportedFormat(file.name)) {
        openFile(file.path)
      }
    }

    elem.addEventListener('dragenter', onDragEnter)
    elem.addEventListener('dragleave', onDragLeave)
    elem.addEventListener('dragover', onDragOver)
    elem.addEventListener('drop', onDrop)
    return () => {
      elem.removeEventListener('dragenter', onDragEnter)
      elem.removeEventListener('dragleave', onDragLeave)
      elem.removeEventListener('dragover', onDragOver)
      elem.removeEventListener('drop', onDrop)
    }
  }, [el, openFile])

  return { isDragOver }
}
