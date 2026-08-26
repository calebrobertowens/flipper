import type { LUTData } from '@shared/ipc-types'

// The currently-loaded 3D LUT lives here rather than in the Zustand store: the
// table is a multi-MB Float32Array and should not be deep-tracked by Immer. The
// store holds only the lightweight metadata (name/enabled/mix) plus a version
// counter that tells ViewerCanvas when to (re)upload this buffer to the GPU.
let current: LUTData | null = null

export function setLoadedLUT(lut: LUTData | null): void {
  current = lut
}

export function getLoadedLUT(): LUTData | null {
  return current
}
