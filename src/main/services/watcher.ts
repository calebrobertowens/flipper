import chokidar, { FSWatcher } from 'chokidar'
import type { WatchEvent } from '../../shared/ipc-types'

type EventCallback = (event: WatchEvent) => void

const watchers = new Map<string, FSWatcher>()

export function startWatch(directory: string, callback: EventCallback): void {
  if (watchers.has(directory)) return

  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  const pending: WatchEvent[] = []

  const flush = () => {
    const events = [...pending]
    pending.length = 0
    for (const e of events) callback(e)
    debounceTimer = null
  }

  const enqueue = (type: WatchEvent['type'], filePath: string) => {
    pending.push({ type, path: filePath })
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(flush, 200)
  }

  const watcher = chokidar.watch(directory, {
    depth: 0,
    ignoreInitial: true,
    persistent: true,
    usePolling: false,
  })

  watcher.on('add', p => enqueue('add', p))
  watcher.on('unlink', p => enqueue('unlink', p))
  watcher.on('change', p => enqueue('change', p))

  watchers.set(directory, watcher)
}

export async function stopWatch(directory: string): Promise<void> {
  const watcher = watchers.get(directory)
  if (watcher) {
    await watcher.close()
    watchers.delete(directory)
  }
}

export async function stopAllWatchers(): Promise<void> {
  for (const [dir, w] of watchers) {
    await w.close()
    watchers.delete(dir)
  }
}
