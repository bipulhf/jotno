import type { UploadInitResult } from '@jotno/shared/types/records'
import { useSyncExternalStore } from 'react'
import { ApiError, api } from './api'
import { getQueryClient } from './query-client'
import { outbox } from './upload-queue'

export type UploadFile = { name: string; blob: Blob; mime: string }
export type UploadJob = {
  id: string
  memberId: string
  grouping: 'one' | 'separate'
  typeHint: string | null
  enhanced: boolean
  files: UploadFile[]
  state: 'queued' | 'uploading' | 'done' | 'error'
  sentBytes: number
  totalBytes: number
  error: string | null
  recordIds: string[]
}

let jobs: UploadJob[] = []
const listeners = new Set<() => void>()
const emit = () => {
  jobs = [...jobs]
  for (const l of listeners) l()
}
let running = false

function put(url: string, file: UploadFile, onProgress: (sent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('content-type', file.mime)
    xhr.upload.onprogress = (e) => onProgress(e.loaded)
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`PUT ${xhr.status}`)))
    xhr.onerror = () => reject(new Error('network'))
    xhr.send(file.blob)
  })
}

async function runJob(job: UploadJob): Promise<void> {
  job.state = 'uploading'
  emit()
  const init = await api.post<UploadInitResult>('/uploads/init', {
    memberId: job.memberId,
    grouping: job.grouping,
    typeHint: job.typeHint,
    enhanced: job.enhanced,
    files: job.files.map((f) => ({ name: f.name, size: f.blob.size, mime: f.mime })),
  })
  let base = 0
  for (const rec of init.records) {
    for (const f of rec.files) {
      const src = job.files.find((x) => x.name === f.name)
      if (!src) continue
      await put(f.putUrl, src, (sent) => {
        job.sentBytes = base + sent
        emit()
      })
      base += src.blob.size
    }
  }
  job.recordIds = init.records.map((r) => r.recordId)
  await api.post('/uploads/complete', { recordIds: job.recordIds })
  job.state = 'done'
  job.sentBytes = job.totalBytes
  emit()
  void getQueryClient().invalidateQueries({ queryKey: ['inbox'] })
  void getQueryClient().invalidateQueries({ queryKey: ['records'] })
}

async function pump(): Promise<void> {
  if (running) return
  running = true
  try {
    for (;;) {
      const next = jobs.find((j) => j.state === 'queued')
      if (!next) break
      try {
        await runJob(next)
      } catch (e) {
        if (
          navigator.onLine === false ||
          (e instanceof ApiError && e.code === 'NETWORK') ||
          (e as Error).message === 'network'
        ) {
          // the connection dropped: keep the files in the outbox and send them when it's back (01 §11)
          await toOutbox(next)
          continue
        }
        next.state = 'error'
        next.error = (e as { code?: string }).code ?? 'NETWORK'
        emit()
      }
    }
  } finally {
    running = false
  }
}

async function toOutbox(job: UploadJob): Promise<void> {
  jobs = jobs.filter((j) => j.id !== job.id)
  emit()
  await outbox.add({
    id: job.id,
    kind: 'upload',
    createdAt: Date.now(),
    memberId: job.memberId,
    grouping: job.grouping,
    typeHint: job.typeHint,
    enhanced: job.enhanced,
    files: job.files,
  })
}

/** Uploads keep going while the user navigates around the app (02 §6.3); offline they wait in the outbox. */
export const uploadManager = {
  enqueue(input: Omit<UploadJob, 'id' | 'state' | 'sentBytes' | 'totalBytes' | 'error' | 'recordIds'>): string {
    const job: UploadJob = {
      ...input,
      id: crypto.randomUUID(),
      state: 'queued',
      sentBytes: 0,
      totalBytes: input.files.reduce((a, f) => a + f.blob.size, 0),
      error: null,
      recordIds: [],
    }
    jobs.push(job)
    emit()
    void pump()
    return job.id
  },
  retry(id: string) {
    const j = jobs.find((x) => x.id === id)
    if (!j) return
    j.state = 'queued'
    j.error = null
    j.sentBytes = 0
    emit()
    void pump()
  },
  dismiss(id: string) {
    jobs = jobs.filter((j) => j.id !== id)
    emit()
  },
  clearDone() {
    jobs = jobs.filter((j) => j.state !== 'done')
    emit()
  },
  list: () => jobs,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useUploads(): UploadJob[] {
  return useSyncExternalStore(uploadManager.subscribe, uploadManager.list, uploadManager.list)
}
