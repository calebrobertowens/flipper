import fs from 'fs'
import path from 'path'
import { detectSequence } from '../../shared/sequence'
import { isSupportedFormat } from '../../shared/formats'
import type { SequenceInfo } from '../../shared/ipc-types'

export async function scanForSequence(
  directory: string,
  hint?: string    // a specific file path to find its sequence
): Promise<SequenceInfo | null> {
  try {
    const entries = await fs.promises.readdir(directory, { withFileTypes: true })
    const imageFiles = entries
      .filter(e => e.isFile() && isSupportedFormat(e.name))
      .map(e => path.join(directory, e.name))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

    if (imageFiles.length < 2) return null

    // If hint given, only consider files with the same prefix
    const candidates = hint
      ? imageFiles.filter(f => {
          const base = path.basename(f).replace(/\d+/, '')
          const hintBase = path.basename(hint).replace(/\d+/, '')
          return base === hintBase
        })
      : imageFiles

    return detectSequence(candidates)
  } catch {
    return null
  }
}
