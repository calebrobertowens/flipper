import fs from 'fs'
import path from 'path'
import { app } from 'electron'

const MAX_RECENT = 20

function getRecentPath(): string {
  return path.join(app.getPath('userData'), 'recent-files.json')
}

export async function getRecentFiles(): Promise<string[]> {
  try {
    const data = await fs.promises.readFile(getRecentPath(), 'utf-8')
    return JSON.parse(data) as string[]
  } catch {
    return []
  }
}

export async function addRecentFile(filePath: string): Promise<void> {
  try {
    const recent = await getRecentFiles()
    const filtered = recent.filter(f => f !== filePath)
    filtered.unshift(filePath)
    const trimmed = filtered.slice(0, MAX_RECENT)
    await fs.promises.writeFile(getRecentPath(), JSON.stringify(trimmed, null, 2), 'utf-8')
  } catch {
    // Ignore errors
  }
}
