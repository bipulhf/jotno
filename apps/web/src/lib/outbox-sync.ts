import { toast } from 'sonner'
import { ApiError, api } from './api'
import { getQueryClient } from './query-client'
import { outbox } from './upload-queue'
import { uploadManager } from './uploads'

let draining = false

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false
const isNetwork = (e: unknown) => e instanceof ApiError && e.code === 'NETWORK'

/** Send everything waiting in the outbox, oldest first; stop at the first network failure. */
export async function drainOutbox(): Promise<void> {
  if (draining || offline()) return
  draining = true
  let sent = 0
  try {
    for (const item of [...outbox.list()]) {
      if (item.kind === 'upload') {
        await outbox.remove(item.id)
        uploadManager.enqueue({
          memberId: item.memberId,
          grouping: item.grouping,
          typeHint: item.typeHint,
          enhanced: item.enhanced,
          files: item.files,
        })
        sent++
        continue
      }
      try {
        await api.post(item.path, item.body)
        await outbox.remove(item.id)
        sent++
      } catch (e) {
        if (isNetwork(e)) break
        // the server refused it (e.g. member removed meanwhile): drop it and say so
        await outbox.remove(item.id)
        toast.error((e as Error).message)
      }
    }
  } finally {
    draining = false
  }
  if (sent) {
    await getQueryClient().invalidateQueries({ queryKey: ['records'] })
    await getQueryClient().invalidateQueries({ queryKey: ['inbox'] })
  }
}

let started = false
/** Load what was waiting from the last session and send it whenever the connection returns. */
export function startOutboxSync(): void {
  if (started || typeof window === 'undefined') return
  started = true
  void outbox.load().then(() => drainOutbox())
  window.addEventListener('online', () => void drainOutbox())
}

/**
 * POST now, or keep it for later when offline. Returns the created id, or null when queued.
 * HTTP errors are thrown as usual.
 */
export async function postOrQueue(path: string, body: unknown): Promise<{ id: string } | null> {
  const queue = async () => {
    await outbox.add({ id: crypto.randomUUID(), kind: 'post', createdAt: Date.now(), path, body })
    return null
  }
  if (offline()) return queue()
  try {
    return await api.post<{ id: string }>(path, body)
  } catch (e) {
    if (isNetwork(e)) return queue()
    throw e
  }
}
