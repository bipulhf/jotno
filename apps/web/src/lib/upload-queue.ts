import { createStore, del, entries, set, type UseStore } from 'idb-keyval'
import { useSyncExternalStore } from 'react'

/**
 * Offline outbox (01 §11): scans/photos and quick entries made without internet are kept in IndexedDB
 * and sent when the connection comes back (or on the next app start).
 */
export type QueuedFile = { name: string; blob: Blob; mime: string }
export type QueuedItem =
  | {
      id: string
      kind: 'upload'
      createdAt: number
      memberId: string
      grouping: 'one' | 'separate'
      typeHint: string | null
      enhanced: boolean
      files: QueuedFile[]
    }
  | { id: string; kind: 'post'; createdAt: number; path: string; body: unknown }

let store: UseStore | null = null
const db = () => {
  store ??= createStore('jotno-outbox', 'items')
  return store
}

let items: QueuedItem[] = []
const listeners = new Set<() => void>()
const emit = () => {
  items = [...items].sort((a, b) => a.createdAt - b.createdAt)
  for (const l of listeners) l()
}

export const outbox = {
  async load(): Promise<QueuedItem[]> {
    try {
      items = (await entries<string, QueuedItem>(db())).map(([, v]) => v)
    } catch {
      items = []
    }
    emit()
    return items
  },
  async add(item: QueuedItem): Promise<void> {
    items.push(item)
    emit()
    try {
      await set(item.id, item, db())
    } catch {
      /* private mode: kept in memory until reload */
    }
  },
  async remove(id: string): Promise<void> {
    items = items.filter((i) => i.id !== id)
    emit()
    try {
      await del(id, db())
    } catch {
      /* already gone */
    }
  },
  list: () => items,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export async function clearQueue(): Promise<void> {
  for (const i of [...items]) await outbox.remove(i.id)
  try {
    const { clear } = await import('idb-keyval')
    await clear(db())
  } catch {
    /* nothing stored */
  }
}

/** "Waiting for internet (2)" */
export function useOutbox(): QueuedItem[] {
  return useSyncExternalStore(outbox.subscribe, outbox.list, () => [])
}
