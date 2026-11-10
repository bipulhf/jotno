import type { FamilyDto, MeDto } from '@jotno/shared/types/api'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { clear, createStore, del, get, set, type UseStore } from 'idb-keyval'
import { ApiError } from './api'

/**
 * Offline store (01 §11, 03 §8): what the app needs to open without a network — who I am, my family,
 * every emergency card, and the last 30 records opened. Everything here is wiped on logout or lock-out.
 */
const RECENT_LIMIT = 30
let store: UseStore | null = null
const db = () => {
  store ??= createStore('jotno-offline', 'kv')
  return store
}
const safe = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try {
    return await fn()
  } catch {
    return fallback
  }
}

/** Thrown when the network is down and nothing was saved for this screen. */
export class OfflineMissing extends Error {
  constructor() {
    super('OFFLINE_MISSING')
  }
}

/** A failed fetch (not an HTTP error): the device is offline or the server can't be reached. */
export const isNetworkError = (e: unknown) =>
  (e instanceof ApiError && e.code === 'NETWORK') ||
  e instanceof TypeError ||
  (typeof navigator !== 'undefined' && navigator.onLine === false && !(e instanceof ApiError))

export const saveMe = (me: MeDto) => safe(() => set('me', me, db()), undefined)
export const readMe = () => safe(() => get<MeDto>('me', db()), undefined)
export const saveFamily = (f: FamilyDto) => safe(() => set('family', f, db()), undefined)
export const readFamily = () => safe(() => get<FamilyDto>('family', db()), undefined)
export const saveCards = (cards: EmergencyCardDto[]) => safe(() => set('cards', cards, db()), undefined)
export const readCards = () => safe(async () => (await get<EmergencyCardDto[]>('cards', db())) ?? [], [])

/** Remember an opened record; the oldest drops out past 30. */
export async function saveRecord(r: RecordDetailDto): Promise<void> {
  await safe(async () => {
    const order = ((await get<string[]>('recent', db())) ?? []).filter((id) => id !== r.id)
    order.unshift(r.id)
    for (const old of order.splice(RECENT_LIMIT)) await del(`rec:${old}`, db())
    await set(`rec:${r.id}`, r, db())
    await set('recent', order, db())
  }, undefined)
}

export const readRecord = (id: string) => safe(() => get<RecordDetailDto>(`rec:${id}`, db()), undefined)
export const recentIds = () => safe(async () => (await get<string[]>('recent', db())) ?? [], [])

export async function forgetRecord(id: string): Promise<void> {
  await safe(async () => {
    await del(`rec:${id}`, db())
    await set(
      'recent',
      ((await get<string[]>('recent', db())) ?? []).filter((x) => x !== id),
      db(),
    )
  }, undefined)
}

/** Logout / lock-out: IndexedDB, the service worker's file cache, and the upload queue. */
export async function wipeOffline(): Promise<void> {
  await safe(() => clear(db()), undefined)
  await safe(async () => {
    const { clearQueue } = await import('./upload-queue')
    await clearQueue()
  }, undefined)
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller)
    navigator.serviceWorker.controller.postMessage({ type: 'WIPE' })
  if (typeof caches !== 'undefined')
    await safe(async () => {
      for (const k of await caches.keys()) if (!k.startsWith('jt-shell-')) await caches.delete(k)
    }, undefined)
}

/**
 * Network first; on success keep a copy, on a network failure serve the copy (or OfflineMissing).
 * HTTP errors (404, 401…) are passed through untouched.
 */
export async function networkFirst<T>(
  fetcher: () => Promise<T>,
  keep: (v: T) => Promise<void>,
  fallback: () => Promise<T | undefined>,
): Promise<T> {
  try {
    const v = await fetcher()
    void keep(v)
    return v
  } catch (e) {
    if (!isNetworkError(e)) throw e
    const saved = await fallback()
    if (saved === undefined) throw new OfflineMissing()
    return saved
  }
}
