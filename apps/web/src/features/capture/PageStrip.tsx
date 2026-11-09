import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { toBanglaDigits } from '@jotno/shared/digits'
import { GripVertical, X } from 'lucide-react'
import { useI18n } from '~/i18n/context'
import type { CapturePage } from '~/lib/capture-store'

function Tile({
  page,
  index,
  onOpen,
  onRemove,
}: {
  page: CapturePage
  index: number
  onOpen: () => void
  onRemove: () => void
}) {
  const { t, locale } = useI18n()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id })
  const n = locale === 'bn' ? toBanglaDigits(index + 1) : String(index + 1)
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'z-10 opacity-80' : ''}
    >
      <div className="relative overflow-hidden rounded-card border border-line bg-surface">
        <button
          type="button"
          onClick={onOpen}
          aria-label={t('capture.editPage', { n })}
          className="press block aspect-[3/4] w-full bg-sunken"
        >
          {page.thumb ? <img src={page.thumb} alt="" className="size-full object-cover" draggable={false} /> : null}
        </button>
        <span className="absolute top-1.5 left-1.5 inline-flex min-w-7 items-center justify-center rounded-full bg-black/75 px-2 text-sm font-semibold text-white">
          {n}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('capture.removePage', { n })}
          className="press absolute top-0 right-0 inline-flex size-11 items-center justify-center text-white"
        >
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-black/75">
            <X size={16} aria-hidden />
          </span>
        </button>
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t('capture.dragPage', { n })}
          className="absolute right-0 bottom-0 inline-flex size-11 touch-none items-center justify-center text-white"
        >
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-black/75">
            <GripVertical size={16} aria-hidden />
          </span>
        </button>
      </div>
    </li>
  )
}

/** Page grid: tap to re-crop, × to delete, drag (long-press on touch) to reorder. */
export function PageStrip({
  pages,
  onReorder,
  onOpen,
  onRemove,
}: {
  pages: CapturePage[]
  onReorder: (ids: string[]) => void
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const ids = pages.map((p) => p.id)
    onReorder(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))))
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={pages.map((p) => p.id)} strategy={rectSortingStrategy}>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4" data-testid="page-strip">
          {pages.map((p, i) => (
            <Tile key={p.id} page={p} index={i} onOpen={() => onOpen(p.id)} onRemove={() => onRemove(p.id)} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
