export interface DecodeFrameRequest {
  filePath: string
  frameIndex: number
}

export interface DecodedFrameResponse {
  buffer: Uint8Array      // raw RGBA8 pixels
  width: number
  height: number
  bitDepth: 8 | 16 | 32
  colorSpace: string
  frameCount: number      // total frames/pages (1 for stills)
  frameDelayMs: number    // 0 for stills
  hasAlpha: boolean
  format: string
  fps?: number            // native frame rate — video only
}

export interface LUTData {
  size: number            // edge length N of the N×N×N cube
  data: Float32Array      // N³ RGBA texels (alpha = 1), red varying fastest
  title: string | null    // TITLE from the .cube file, if present
}

export interface ThumbnailRequest {
  filePath: string
  size?: number           // max dimension, default 160
}

export interface ThumbnailResponse {
  dataUrl: string         // data:image/png;base64,...
  width: number
  height: number
}

export interface MetadataResponse {
  exif: Record<string, unknown> | null
  iptc: Record<string, unknown> | null
  xmp: Record<string, unknown> | null
  icc: { description?: string; colorSpace?: string } | null
  raw: Record<string, unknown>
}

export interface FileEntry {
  path: string
  name: string
  size: number
  mtimeMs: number
}

export interface SequenceInfo {
  pattern: string          // e.g. "frame_%04d.png"
  files: string[]          // ordered list of absolute paths
  directory: string
  firstFrame: number
  lastFrame: number
  frameCount: number
  prefix: string
  padding: number
  extension: string
}

export type WatchEventType = 'add' | 'unlink' | 'change'

export interface WatchEvent {
  type: WatchEventType
  path: string
}

// ─── Video export ─────────────────────────────────────────
export type EncoderPreset = 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow' | 'slower' | 'veryslow'

export interface ExportVideoRequest {
  /** 'sequence' = one file per frame; 'animated' = multi-frame single file */
  sourceType: 'sequence' | 'animated'
  /** Ordered file paths (sequence) or single path repeated per frame (animated) */
  framePaths: Array<{ filePath: string; frameIndex: number }>
  outputPath: string
  fps: number
  /** H.264 CRF — lower = better quality. 0=lossless, 18=visually lossless, 23=default, 35=low */
  crf: number
  preset: EncoderPreset
}

export interface ExportProgress {
  stage: 'encoding' | 'done' | 'error' | 'cancelled'
  framesProcessed: number
  totalFrames: number
  percent: number        // 0–100
  message: string
  error?: string
}
