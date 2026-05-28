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

export function detectSequence(files: string[]): SequenceInfo | null {
  if (files.length < 2) return null

  const parsed: ParsedEntry[] = []
  for (const f of files) {
    const name = getBaseName(getFileName(f))
    const ext = getExt(getFileName(f))
    const dir = getDirName(f)
    const match = name.match(/^(.*?)(\d+)$/)
    if (match) {
      parsed.push({ filePath: f, dir, ext, prefix: match[1], numStr: match[2], num: parseInt(match[2], 10) })
    }
  }

  if (parsed.length < 2) return null

  // Group by dir + prefix + ext
  const groups = new Map<string, ParsedEntry[]>()
  for (const p of parsed) {
    const key = `${p.dir}|||${p.prefix}|||${p.ext}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(p)
  }

  // Largest group wins
  let best: ParsedEntry[] | null = null
  for (const g of groups.values()) {
    if (!best || g.length > best.length) best = g
  }

  if (!best || best.length < 2) return null

  best.sort((a, b) => a.num - b.num)

  const padding = best[0].numStr.length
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
