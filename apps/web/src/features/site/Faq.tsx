import { Plus } from 'lucide-react'
import { useT } from '~/i18n/context'

export const FAQ_KEYS = ['safe', 'doctor', 'offline', 'pay', 'members'] as const

/** Questions and answers as native disclosure widgets (work without JavaScript). */
export function Faq({ keys = FAQ_KEYS }: { keys?: readonly (typeof FAQ_KEYS)[number][] }) {
  const t = useT()
  return (
    <div className="mt-10 divide-y divide-line border-y border-line">
      {keys.map((k) => (
        <details key={k} className="reveal group py-2">
          <summary className="flex min-h-14 list-none items-center justify-between gap-4 rounded-card px-1 py-3 text-md font-semibold text-ink transition-colors hover:text-ink-2 [&::-webkit-details-marker]:hidden">
            {t(`site.faq.${k}.q`)}
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-sunken transition-transform duration-300 group-open:rotate-45">
              <Plus size={18} aria-hidden />
            </span>
          </summary>
          <p className="animate-fade max-w-3xl px-1 pb-4 text-ink-2">{t(`site.faq.${k}.a`)}</p>
        </details>
      ))}
    </div>
  )
}
