import { useSyncExternalStore } from 'react'
import type { Rotation } from './image/render'
import type { Rect } from './image/scan'

export type CapturePage = {
  id: string
  source: File
  crop: Rect | null
  rotation: Rotation
  enhance: boolean
  rendered: Blob | null
  thumb: string | null
}

type State = { pages: CapturePage[]; editing: string | null; memberId: string | null; typeHint: string | null }

let state: State = { pages: [], editing: null, memberId: null, typeHint: null }
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}

export const captureStore = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch }
    emit()
  },
  addSource(file: File): string {
    const page: CapturePage = {
      id: crypto.randomUUID(),
      source: file,
      crop: null,
      rotation: 0,
      enhance: true,
      rendered: null,
      thumb: null,
    }
    state = { ...state, pages: [...state.pages, page], editing: page.id }
    emit()
    return page.id
  },
  updatePage(id: string, patch: Partial<CapturePage>) {
    state = { ...state, pages: state.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
    emit()
  },
  removePage(id: string) {
    const p = state.pages.find((x) => x.id === id)
    if (p?.thumb) URL.revokeObjectURL(p.thumb)
    state = {
      ...state,
      pages: state.pages.filter((x) => x.id !== id),
      editing: state.editing === id ? null : state.editing,
    }
    emit()
  },
  reorder(ids: string[]) {
    state = {
      ...state,
      pages: ids.map((id) => state.pages.find((p) => p.id === id)).filter((p): p is CapturePage => Boolean(p)),
    }
    emit()
  },
  reset() {
    for (const p of state.pages) if (p.thumb) URL.revokeObjectURL(p.thumb)
    state = { pages: [], editing: null, memberId: state.memberId, typeHint: null }
    emit()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useCapture(): State {
  return useSyncExternalStore(captureStore.subscribe, captureStore.get, captureStore.get)
}
