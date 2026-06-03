import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { SequenceInfo, FileEntry, MetadataResponse, ExportProgress } from '@shared/ipc-types'
import type { ChannelMode } from '../gl/WebGLRenderer'
import { frameCache } from '../cache/FrameCache'

// ─── Viewer slice ─────────────────────────────────────────
export interface ViewerState {
  currentFilePath: string | null
  frameIndex: number
  frameCount: number
  imageWidth: number
  imageHeight: number
  format: string
  colorSpace: string
  bitDepth: number
  hasAlpha: boolean
  zoom: number           // 0 = fit-to-window
  panX: number
  panY: number
  rotation: 0 | 90 | 180 | 270
  mirrorH: boolean
  mirrorV: boolean
  isLoading: boolean
  loadError: string | null
}

// ─── Playback slice ───────────────────────────────────────
export interface PlaybackState {
  isPlaying: boolean
  fps: number
  loopMode: 'none' | 'loop' | 'bounce'
  bounceDir: 1 | -1
}

// ─── Channel/display slice ────────────────────────────────
export interface ChannelState {
  channelMode: ChannelMode
  exposure: number
  gamma: number
  contrast: number
  saturation: number
  temperature: number
  tint: number
  lutName: string | null   // loaded 3D LUT's display name, null = none
  lut3dEnabled: boolean
  lut3dMix: number         // 0..1 blend toward the LUT result
  lutVersion: number       // bumped on load/clear → triggers GPU (re)upload
  falseColor: boolean
}

// ─── UI slice ─────────────────────────────────────────────
export interface UIState {
  theme: 'dark' | 'light'
  sidePanelOpen: boolean
  sidePanelTab: 'channels' | 'metadata' | 'fileinfo'
  thumbnailStripVisible: boolean
  frameCounterVisible: boolean
  fullscreen: boolean
  chromeHidden: boolean
  colorPickerActive: boolean
  colorPickerPos: { x: number; y: number } | null
  colorPickerValue: { r: number; g: number; b: number; a: number } | null
}

// ─── Library slice ────────────────────────────────────────
export interface LibraryState {
  directoryPath: string | null
  fileList: FileEntry[]
  recentFiles: string[]
  sequenceInfo: SequenceInfo | null
  selectedIndex: number
  metadata: MetadataResponse | null
}

// ─── Export slice ─────────────────────────────────────────
export interface ExportState {
  exportDialogOpen: boolean
  isExporting: boolean
  exportProgress: ExportProgress | null
}

// ─── Combined store ───────────────────────────────────────
type Store = ViewerState & PlaybackState & ChannelState & UIState & LibraryState & ExportState & {
  // Viewer actions
  setCurrentFile: (path: string, width: number, height: number, frameCount: number, format: string, colorSpace: string, bitDepth: number, hasAlpha: boolean) => void
  setFrameIndex: (i: number) => void
  setZoom: (z: number) => void
  setPan: (x: number, y: number) => void
  resetView: () => void
  setRotation: (r: 0 | 90 | 180 | 270) => void
  rotateCW: () => void
  rotateCCW: () => void
  toggleMirrorH: () => void
  toggleMirrorV: () => void
  setLoading: (b: boolean) => void
  setLoadError: (e: string | null) => void
  // Playback actions
  play: () => void
  pause: () => void
  togglePlay: () => void
  setFPS: (fps: number) => void
  setLoopMode: (m: PlaybackState['loopMode']) => void
  nextFrame: () => void
  prevFrame: () => void
  firstFrame: () => void
  lastFrame: () => void
  // Channel actions
  setChannel: (c: ChannelMode) => void
  setExposure: (e: number) => void
  setGamma: (g: number) => void
  setContrast: (c: number) => void
  setSaturation: (s: number) => void
  setTemperature: (t: number) => void
  setTint: (t: number) => void
  resetColorCorrection: () => void
  setLUT: (name: string) => void
  clearLUT: () => void
  toggleLUTEnabled: () => void
  setLUTMix: (m: number) => void
  toggleFalseColor: () => void
  // UI actions
  setTheme: (t: UIState['theme']) => void
  toggleTheme: () => void
  setSidePanelTab: (t: UIState['sidePanelTab']) => void
  toggleSidePanel: () => void
  toggleThumbnailStrip: () => void
  toggleFrameCounter: () => void
  setFullscreen: (f: boolean) => void
  toggleChromeHidden: () => void
  setColorPicker: (active: boolean, pos?: { x: number; y: number }, val?: { r: number; g: number; b: number; a: number }) => void
  // Library actions
  setDirectory: (path: string) => void
  setFileList: (files: FileEntry[]) => void
  setSelectedIndex: (i: number) => void
  setSequence: (seq: SequenceInfo | null) => void
  setMetadata: (m: MetadataResponse | null) => void
  setRecentFiles: (files: string[]) => void
  // Lightweight update used during sequence playback — does NOT reset zoom/pan
  updateCurrentFrame: (path: string, width: number, height: number, format: string, colorSpace: string, bitDepth: number, hasAlpha: boolean) => void
  // Export actions
  openExportDialog: () => void
  closeExportDialog: () => void
  setExporting: (b: boolean) => void
  setExportProgress: (p: ExportProgress | null) => void
  // Reset everything back to the initial empty state
  resetSession: () => void
}

export const useStore = create<Store>()(
  immer((set) => ({
    // ── Viewer defaults ──
    currentFilePath: null,
    frameIndex: 0,
    frameCount: 1,
    imageWidth: 0,
    imageHeight: 0,
    format: '',
    colorSpace: '',
    bitDepth: 8,
    hasAlpha: false,
    zoom: 0,
    panX: 0,
    panY: 0,
    rotation: 0,
    mirrorH: false,
    mirrorV: false,
    isLoading: false,
    loadError: null,

    // ── Playback defaults ──
    isPlaying: false,
    fps: 24,
    loopMode: 'loop',
    bounceDir: 1,

    // ── Channel defaults ──
    channelMode: 'rgb',
    exposure: 0,
    gamma: 1,
    contrast: 1,
    saturation: 1,
    temperature: 0,
    tint: 0,
    lutName: null,
    lut3dEnabled: false,
    lut3dMix: 1,
    lutVersion: 0,
    falseColor: false,

    // ── UI defaults ──
    theme: 'dark',
    sidePanelOpen: true,
    sidePanelTab: 'channels',
    thumbnailStripVisible: true,
    frameCounterVisible: false,
    fullscreen: false,
    chromeHidden: false,
    colorPickerActive: false,
    colorPickerPos: null,
    colorPickerValue: null,

    // ── Library defaults ──
    directoryPath: null,
    fileList: [],
    recentFiles: [],
    sequenceInfo: null,
    selectedIndex: -1,
    metadata: null,

    // ── Export defaults ──
    exportDialogOpen: false,
    isExporting: false,
    exportProgress: null,

    // ── Viewer actions ──
    setCurrentFile: (path, width, height, frameCount, format, colorSpace, bitDepth, hasAlpha) => set(s => {
      s.currentFilePath = path
      s.imageWidth = width
      s.imageHeight = height
      s.frameCount = frameCount
      s.format = format
      s.colorSpace = colorSpace
      s.bitDepth = bitDepth
      s.hasAlpha = hasAlpha
      s.zoom = 0
      s.panX = 0
      s.panY = 0
      s.isLoading = false
      s.loadError = null
    }),
    setFrameIndex: (i) => set(s => { s.frameIndex = i }),
    setZoom: (z) => set(s => { s.zoom = Math.max(0.02, z) }),
    setPan: (x, y) => set(s => { s.panX = x; s.panY = y }),
    resetView: () => set(s => { s.zoom = 0; s.panX = 0; s.panY = 0 }),
    setRotation: (r) => set(s => { s.rotation = r }),
    rotateCW: () => set(s => { s.rotation = ((s.rotation + 90) % 360) as 0 | 90 | 180 | 270 }),
    rotateCCW: () => set(s => { s.rotation = ((s.rotation + 270) % 360) as 0 | 90 | 180 | 270 }),
    toggleMirrorH: () => set(s => { s.mirrorH = !s.mirrorH }),
    toggleMirrorV: () => set(s => { s.mirrorV = !s.mirrorV }),
    setLoading: (b) => set(s => { s.isLoading = b }),
    setLoadError: (e) => set(s => { s.loadError = e; s.isLoading = false }),

    // ── Playback actions ──
    play: () => set(s => { s.isPlaying = true }),
    pause: () => set(s => { s.isPlaying = false }),
    togglePlay: () => set(s => { s.isPlaying = !s.isPlaying }),
    setFPS: (fps) => set(s => { s.fps = fps }),
    setLoopMode: (m) => set(s => { s.loopMode = m }),
    nextFrame: () => set(s => {
      const next = s.frameIndex + 1
      if (next >= s.frameCount) {
        if (s.loopMode === 'loop') s.frameIndex = 0
        else if (s.loopMode === 'bounce') { s.bounceDir = -1; s.frameIndex = Math.max(0, s.frameCount - 2) }
        else { s.isPlaying = false }
      } else { s.frameIndex = next }
    }),
    prevFrame: () => set(s => {
      const prev = s.frameIndex - 1
      if (prev < 0) {
        if (s.loopMode === 'loop') s.frameIndex = s.frameCount - 1
        else if (s.loopMode === 'bounce') { s.bounceDir = 1; s.frameIndex = Math.min(1, s.frameCount - 1) }
        else { s.isPlaying = false }
      } else { s.frameIndex = prev }
    }),
    firstFrame: () => set(s => { s.frameIndex = 0; s.isPlaying = false }),
    lastFrame: () => set(s => { s.frameIndex = Math.max(0, s.frameCount - 1); s.isPlaying = false }),

    // ── Channel actions ──
    setChannel: (c) => set(s => { s.channelMode = c }),
    setExposure: (e) => set(s => { s.exposure = Math.max(-10, Math.min(10, e)) }),
    setGamma: (g) => set(s => { s.gamma = Math.max(0.1, Math.min(4, g)) }),
    setContrast: (c) => set(s => { s.contrast = Math.max(0, Math.min(2, c)) }),
    setSaturation: (v) => set(s => { s.saturation = Math.max(0, Math.min(2, v)) }),
    setTemperature: (t) => set(s => { s.temperature = Math.max(-1, Math.min(1, t)) }),
    setTint: (t) => set(s => { s.tint = Math.max(-1, Math.min(1, t)) }),
    resetColorCorrection: () => set(s => {
      s.contrast = 1
      s.saturation = 1
      s.temperature = 0
      s.tint = 0
    }),
    setLUT: (name) => set(s => { s.lutName = name; s.lut3dEnabled = true; s.lutVersion++ }),
    clearLUT: () => set(s => { s.lutName = null; s.lut3dEnabled = false; s.lutVersion++ }),
    toggleLUTEnabled: () => set(s => { if (s.lutName) s.lut3dEnabled = !s.lut3dEnabled }),
    setLUTMix: (m) => set(s => { s.lut3dMix = Math.max(0, Math.min(1, m)) }),
    toggleFalseColor: () => set(s => { s.falseColor = !s.falseColor }),

    // ── UI actions ──
    setTheme: (t) => set(s => { s.theme = t }),
    toggleTheme: () => set(s => { s.theme = s.theme === 'dark' ? 'light' : 'dark' }),
    setSidePanelTab: (t) => set(s => { s.sidePanelTab = t }),
    toggleSidePanel: () => set(s => { s.sidePanelOpen = !s.sidePanelOpen }),
    toggleThumbnailStrip: () => set(s => { s.thumbnailStripVisible = !s.thumbnailStripVisible }),
    toggleFrameCounter: () => set(s => { s.frameCounterVisible = !s.frameCounterVisible }),
    setFullscreen: (f) => set(s => { s.fullscreen = f }),
    toggleChromeHidden: () => set(s => { s.chromeHidden = !s.chromeHidden }),
    setColorPicker: (active, pos, val) => set(s => {
      s.colorPickerActive = active
      if (pos) s.colorPickerPos = pos
      if (val) s.colorPickerValue = val
    }),

    // ── Library actions ──
    setDirectory: (path) => set(s => { s.directoryPath = path }),
    setFileList: (files) => set(s => { s.fileList = files }),
    setSelectedIndex: (i) => set(s => { s.selectedIndex = i }),
    setSequence: (seq) => set(s => { s.sequenceInfo = seq }),
    setMetadata: (m) => set(s => { s.metadata = m }),
    setRecentFiles: (files) => set(s => { s.recentFiles = files }),

    // ── Export actions ──
    openExportDialog: () => set(s => { s.exportDialogOpen = true }),
    closeExportDialog: () => set(s => { s.exportDialogOpen = false; s.isExporting = false; s.exportProgress = null }),
    setExporting: (b) => set(s => { s.isExporting = b }),
    setExportProgress: (p) => set(s => { s.exportProgress = p }),

    // Lightweight frame update for sequence playback — preserves zoom/pan/rotation
    updateCurrentFrame: (path, width, height, format, colorSpace, bitDepth, hasAlpha) => set(s => {
      s.currentFilePath = path
      s.imageWidth = width
      s.imageHeight = height
      s.frameIndex = 0
      s.frameCount = 1
      s.format = format
      s.colorSpace = colorSpace
      s.bitDepth = bitDepth
      s.hasAlpha = hasAlpha
      s.isLoading = false
      s.loadError = null
      // zoom / panX / panY / rotation / mirror intentionally NOT reset
    }),

    resetSession: () => {
      frameCache.clear()
      set(s => {
        // Viewer
        s.currentFilePath = null
        s.frameIndex = 0
        s.frameCount = 1
        s.imageWidth = 0
        s.imageHeight = 0
        s.format = ''
        s.colorSpace = ''
        s.bitDepth = 8
        s.hasAlpha = false
        s.zoom = 0
        s.panX = 0
        s.panY = 0
        s.isLoading = false
        s.loadError = null
        // Playback
        s.isPlaying = false
        // Library
        s.directoryPath = null
        s.fileList = []
        s.sequenceInfo = null
        s.selectedIndex = -1
        s.metadata = null
      })
    },
  }))
)
