import type { DecodedFrameResponse } from '@shared/ipc-types'

const DEFAULT_MAX_BYTES = 512 * 1024 * 1024  // 512 MB

interface CachedFrame extends DecodedFrameResponse {
  byteLength: number
  lastAccess: number
}

export class FrameCache {
  private map = new Map<string, CachedFrame>()
  private usedBytes = 0
  private maxBytes: number

  constructor(maxBytes = DEFAULT_MAX_BYTES) {
    this.maxBytes = maxBytes
  }

  key(filePath: string, frameIndex: number): string {
    return `${filePath}::${frameIndex}`
  }

  get(filePath: string, frameIndex: number): CachedFrame | undefined {
    const k = this.key(filePath, frameIndex)
    const v = this.map.get(k)
    if (!v) return undefined
    v.lastAccess = Date.now()
    // Move to end (MRU)
    this.map.delete(k)
    this.map.set(k, v)
    return v
  }

  set(filePath: string, frameIndex: number, frame: DecodedFrameResponse): void {
    const k = this.key(filePath, frameIndex)
    const byteLength = frame.buffer.byteLength

    // Remove existing entry if any
    if (this.map.has(k)) {
      this.usedBytes -= this.map.get(k)!.byteLength
      this.map.delete(k)
    }

    // Evict LRU until we have room
    while (this.usedBytes + byteLength > this.maxBytes && this.map.size > 0) {
      const firstKey = this.map.keys().next().value!
      this.usedBytes -= this.map.get(firstKey)!.byteLength
      this.map.delete(firstKey)
    }

    this.map.set(k, { ...frame, byteLength, lastAccess: Date.now() })
    this.usedBytes += byteLength
  }

  has(filePath: string, frameIndex: number): boolean {
    return this.map.has(this.key(filePath, frameIndex))
  }

  evict(filePath: string, frameIndex: number): void {
    const k = this.key(filePath, frameIndex)
    const v = this.map.get(k)
    if (v) {
      this.usedBytes -= v.byteLength
      this.map.delete(k)
    }
  }

  clear(): void {
    this.map.clear()
    this.usedBytes = 0
  }

  get usedMB(): number {
    return this.usedBytes / (1024 * 1024)
  }
}

export const frameCache = new FrameCache()
