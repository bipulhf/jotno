import { Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Field, type FieldChrome } from './Field'

/** Split pasted or typed text into separate items (new lines, commas, semicolons). */
const split = (text: string) =>
  text
    .split(/[\n,;،]+/)
    .map((x) => x.trim())
    .filter(Boolean)

/**
 * A list of short items shown as removable tags, with a box to add more (Enter, comma or the + button).
 * The value is one item per line, the same shape the record forms already store.
 */
export function TagInput({
  value,
  onChange,
  placeholder,
  ...chrome
}: FieldChrome & { value: string; onChange: (value: string) => void; placeholder?: string | undefined }) {
  const t = useT()
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // one tag per distinct item (an AI draft can repeat a line)
  const tags = [
    ...new Map(
      value
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => [x.toLowerCase(), x] as const),
    ).values(),
  ]
  const commit = (list: string[]) => onChange(list.join('\n'))
  const add = (text: string) => {
    const fresh = split(text).filter((x) => !tags.some((y) => y.toLowerCase() === x.toLowerCase()))
    if (fresh.length) commit([...tags, ...fresh])
    setDraft('')
  }
  const remove = (i: number) => {
    commit(tags.filter((_, j) => j !== i))
    input.current?.focus()
  }

  return (
    <Field {...chrome}>
      {({ id, describedBy, invalid }) => (
        <div
          className={cn(
            'flex min-h-12 flex-wrap items-center gap-2 rounded-input border bg-surface p-2 focus-within:outline-3 focus-within:outline-focus',
            invalid ? 'border-2 border-high' : 'border-line-strong',
          )}
        >
          {tags.length ? (
            <ul className="flex flex-wrap gap-2">
              {tags.map((tag, i) => (
                <li
                  key={tag.toLowerCase()}
                  className="animate-pop inline-flex max-w-full items-center gap-1 rounded-full bg-tint py-1 pr-1 pl-3 text-ink"
                >
                  <span className="min-w-0 break-words">{tag}</span>
                  <button
                    type="button"
                    aria-label={t('tags.remove', { name: tag })}
                    onClick={() => remove(i)}
                    className="press inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface hover:text-ink"
                  >
                    <X size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <span className="flex min-w-[10rem] flex-1 items-center gap-1">
            <input
              ref={input}
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              value={draft}
              enterKeyHint="enter"
              autoComplete="off"
              placeholder={placeholder ?? (tags.length ? t('tags.addMore') : t('tags.placeholder'))}
              onChange={(e) => {
                const v = e.target.value
                // a comma or a pasted list adds what came before it
                if (/[\n,;،]/.test(v)) add(v)
                else setDraft(v)
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text')
                if (/[\n,;،]/.test(text)) {
                  e.preventDefault()
                  add(`${draft}${text}`)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  add(draft)
                } else if (e.key === 'Backspace' && !draft && tags.length) {
                  e.preventDefault()
                  setDraft(tags.at(-1) ?? '')
                  commit(tags.slice(0, -1))
                }
              }}
              onBlur={() => {
                if (draft.trim()) add(draft)
              }}
              className="min-h-10 min-w-0 flex-1 bg-transparent px-1.5 text-base text-ink placeholder:text-ink-3 focus:outline-none"
            />
            {draft.trim() ? (
              <button
                type="button"
                aria-label={t('tags.add', { name: draft.trim() })}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(draft)}
                className="press inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary"
              >
                <Plus size={18} aria-hidden />
              </button>
            ) : null}
          </span>
        </div>
      )}
    </Field>
  )
}
