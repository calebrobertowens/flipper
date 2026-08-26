import type { DecodedFrameResponse } from '@shared/ipc-types'

const DEFAULT_MAX_BYTES = 512 * 1024 * 1024  // 512 MB

const EMPTY_FRAMES: ReadonlySet<number> = new Set<number>()

interface CachedFrame extends DecodedFrameResponse {
  byteLength: number
  lastAccess: number
  // Stored so eviction (which only has the LRU key) can update the per-path index.
  filePath: string
  frameIndex: number
}

export class FrameCache {
  private map = new Map<string, CachedFrame>()
  // Which frame indices are resident per file — lets the UI query the cached
  // region cheaply (e.g. to paint a cached-region bar on the scrubber).
  private cachedByPath = new Map<string, Set<number>>()
  private usedBytes = 0
  private maxBytes: number

  constructor(maxBytes = DEFAULT_MAX_BYTES) {
    this.maxBytes = maxBytes
  }

  key(filePath: string, frameIndex: number): string {
    return `${filePath}::${frameIndex}`
  }

  private trackAdd(filePath: string, frameIndex: number): void {
    let s = this.cachedByPath.get(filePath)
    if (!s) {
      s = new Set<number>()
      this.cachedByPath.set(filePath, s)
    }
    s.add(frameIndex)
  }

  /** Remove a single entry by its LRU key, keeping usedBytes + the index in sync. */
  private removeKey(k: string): void {
    const v = this.map.get(k)
    if (!v) return
    this.usedBytes -= v.byteLength
    this.map.delete(k)
    const s = this.cachedByPath.get(v.filePath)
    if (s) {
      s.delete(v.frameIndex)
      if (s.size === 0) this.cachedByPath.delete(v.filePath)
    }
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
    if (this.map.has(k)) this.removeKey(k)

    // Evict LRU until we have room
    while (this.usedBytes + byteLength > this.maxBytes && this.map.size > 0) {
      const firstKey = this.map.keys().next().value!
      this.removeKey(firstKey)
    }

    this.map.set(k, { ...frame, byteLength, lastAccess: Date.now(), filePath, frameIndex })
    this.usedBytes += byteLength
    this.trackAdd(filePath, frameIndex)
  }

  has(filePath: string, frameIndex: number): boolean {
    return this.map.has(this.key(filePath, frameIndex))
  }

  evict(filePath: string, frameIndex: number): void {
    this.removeKey(this.key(filePath, frameIndex))
  }

  clear(): void {
    this.map.clear()
    this.cachedByPath.clear()
    this.usedBytes = 0
  }

  /** The set of frame indices currently resident for a file (read-only). */
  cachedFrames(filePath: string): ReadonlySet<number> {
    return this.cachedByPath.get(filePath) ?? EMPTY_FRAMES
  }

  /** How many frames of a file are currently resident. */
  cachedCount(filePath: string): number {
    return this.cachedByPath.get(filePath)?.size ?? 0
  }

  /** Resize the budget; evicts LRU entries immediately if shrinking below usage. */
  setMaxBytes(maxBytes: number): void {
    this.maxBytes = maxBytes
    while (this.usedBytes > this.maxBytes && this.map.size > 0) {
      const firstKey = this.map.keys().next().value!
      this.removeKey(firstKey)
    }
  }

  get usedMB(): number {
    return this.usedBytes / (1024 * 1024)
  }
}

export const frameCache = new FrameCache()
