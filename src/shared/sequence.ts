import type { SequenceInfo } from './ipc-types'

// Normalise Windows backslashes
function normPath(p: string): string {
  return p.replace(/\\/g, '/')
}

function getExt(name: string): string {
  const i = name.lastIndexOf('.')
  return i === -1 ? '' : name.slice(i).toLowerCase()
}

function getBaseName(name: string): string {
  const i = name.lastIndexOf('.')
  return i === -1 ? name : name.slice(0, i)
}

function getDirName(p: string): string {
  const norm = normPath(p)
  const i = norm.lastIndexOf('/')
  return i === -1 ? '.' : norm.slice(0, i)
}

function getFileName(p: string): string {
  return normPath(p).split('/').pop() ?? p
}

interface ParsedEntry {
  filePath: string
  dir: string
  ext: string
  prefix: string
  numStr: string
  num: number
}

// Split a path into its sequence-grouping parts: a prefix and the trailing
// digit run (the frame number). Returns null when there's no trailing number.
function parseEntry(filePath: string): ParsedEntry | null {
  const name = getBaseName(getFileName(filePath))
  const ext = getExt(getFileName(filePath))
  const dir = getDirName(filePath)
  const match = name.match(/^(.*?)(\d+)$/)
  if (!match) return null
  return { filePath, dir, ext, prefix: match[1], numStr: match[2], num: parseInt(match[2], 10) }
}

function groupKey(p: { dir: string; prefix: string; ext: string }): string {
  return `${p.dir}|||${p.prefix}|||${p.ext}`
}

export function detectSequence(files: string[], hint?: string): SequenceInfo | null {
  if (files.length < 2) return null

  const parsed: ParsedEntry[] = []
  for (const f of files) {
    const p = parseEntry(f)
    if (p) parsed.push(p)
  }

  if (parsed.length < 2) return null

  // Group by dir + prefix + ext
  const groups = new Map<string, ParsedEntry[]>()
  for (const p of parsed) {
    const key = groupKey(p)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(p)
  }

  // Prefer the group the opened file (hint) belongs to; only fall back to the
  // largest group when there's no usable hint, so opening one sequence in a
  // folder of several doesn't silently switch to a different one.
  let best: ParsedEntry[] | null = null
  const hintParsed = hint ? parseEntry(hint) : null
  if (hintParsed) best = groups.get(groupKey(hintParsed)) ?? null
  if (!best) {
    for (const g of groups.values()) {
      if (!best || g.length > best.length) best = g
    }
  }

  if (!best || best.length < 2) return null

  best.sort((a, b) => a.num - b.num)

  // Fixed-width (zero-padded) sequences share one digit length → use it; an
  // unpadded run that crosses a digit boundary (8,9,10,…) has none, so emit %d.
  const lengths = best.map(b => b.numStr.length)
  const padding = lengths.every(l => l === lengths[0]) ? lengths[0] : 1
  const { prefix, ext, dir } = best[0]
  const pattern = `${prefix}%0${padding}d${ext}`

  return {
    pattern,
    files: best.map(b => b.filePath),
    directory: dir,
    firstFrame: best[0].num,
    lastFrame: best[best.length - 1].num,
    frameCount: best.length,
    prefix,
    padding,
    extension: ext,
  }
}
