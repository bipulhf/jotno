import { toBanglaDigits } from '@jotno/shared/digits'
import { formatDate } from '@jotno/shared/format'
import type { PublicEmergencyDto } from '@jotno/shared/types/sharing'
import { AlertTriangle, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '~/i18n/context'

type BiKey =
  | 'title'
  | 'blood'
  | 'contacts'
  | 'allergies'
  | 'conditions'
  | 'medicines'
  | 'note'
  | 'none'
  | 'noneKnown'
  | 'disclaimer'
  | 'updated'
  | 'age'
  | 'male'
  | 'female'
  | 'other'
  | 'mild'
  | 'moderate'
  | 'severe'
  | 'goneTitle'
  | 'goneBody'
  | 'call999'

/**
 * Bangla and English at once, whatever the reader's app language (01 §10: a stranger may read either).
 * Both catalogs carry the same `emergency.card.bn.*` and `emergency.card.en.*` strings; numbers are
 * passed pre-formatted so each language keeps its own digits.
 */
export function useBilingual() {
  const { t } = useI18n()
  return {
    bn: (k: BiKey, v?: Record<string, string>) => t(`emergency.card.bn.${k}`, v),
    en: (k: BiKey, v?: Record<string, string>) => t(`emergency.card.en.${k}`, v),
  }
}

/** A label in both languages: Bangla first, English underneath (or beside, when there is room). */
export function Bi({
  k,
  v,
  className,
}: {
  k: BiKey
  v?: { bn: Record<string, string>; en: Record<string, string> }
  className?: string
}) {
  const b = useBilingual()
  return (
    <span className={className}>
      <span lang="bn" className="block">
        {b.bn(k, v?.bn)}
      </span>
      <span lang="en" className="block text-[0.9em]">
        {b.en(k, v?.en)}
      </span>
    </span>
  )
}

/**
 * The emergency card (01 §10, 02 §6.14): large type, red-accent header, every label in Bangla and English,
 * emergency contacts first with call buttons.
 */
export function EmergencyCard({ card, children }: { card: PublicEmergencyDto; children?: ReactNode }) {
  const { t } = useI18n()
  const b = useBilingual()
  const ageBn = card.age !== null ? b.bn('age', { n: toBanglaDigits(card.age) }) : null
  const ageEn = card.age !== null ? b.en('age', { n: String(card.age) }) : null
  const updated = { bn: { date: formatDate(card.updatedAt, 'bn') }, en: { date: formatDate(card.updatedAt, 'en') } }
  return (
    <article className="overflow-hidden rounded-card border-2 border-high bg-surface" aria-labelledby="em-name">
      <header className="flex items-center gap-3 bg-high px-4 py-2.5 text-surface">
        <AlertTriangle size={24} aria-hidden className="shrink-0" />
        <Bi k="title" className="font-heading text-md leading-snug font-semibold" />
      </header>
      <div className="space-y-5 p-4">
        <div className="flex items-start gap-4">
          {card.photoUrl ? (
            <img
              src={card.photoUrl}
              alt=""
              width={72}
              height={72}
              className="size-[72px] shrink-0 rounded-full object-cover"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 id="em-name" className="font-heading text-2xl leading-tight font-semibold break-words">
              {card.name}
            </h2>
            {ageBn || card.sex ? (
              <p className="mt-1 text-md text-ink-2">
                <span lang="bn" className="block">
                  {[ageBn, card.sex ? b.bn(card.sex) : null].filter(Boolean).join(' · ')}
                </span>
                <span lang="en" className="block">
                  {[ageEn, card.sex ? b.en(card.sex) : null].filter(Boolean).join(' · ')}
                </span>
              </p>
            ) : null}
          </div>
          <div className="shrink-0 rounded-card border-2 border-high px-3 py-1.5 text-center">
            <Bi k="blood" className="text-sm font-medium text-ink-2" />
            <p className="font-heading text-2xl leading-none font-bold text-high tabular">
              {card.bloodGroup === 'unknown' ? '?' : card.bloodGroup}
            </p>
          </div>
        </div>

        <Section k="contacts">
          {card.contacts.length ? (
            <ul className="space-y-2">
              {card.contacts.map((c) => (
                <li key={`${c.name}${c.phone}`}>
                  <a
                    href={`tel:${c.phone.replace(/[^+0-9]/g, '')}`}
                    className="press flex min-h-14 items-center gap-3 rounded-card bg-primary px-4 py-2 text-on-primary"
                  >
                    <Phone size={22} aria-hidden className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-semibold break-words">
                        {c.name}
                        {c.relation ? <span className="font-normal"> · {c.relation}</span> : null}
                      </span>
                      <span className="block tabular">{c.phone}</span>
                    </span>
                    <span className="sr-only">{t('emergency.call', { name: c.name })}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <Bi k="none" className="text-ink-2" />
          )}
        </Section>

        <Section k="allergies">
          {card.allergies.length ? (
            <ul className="space-y-2">
              {card.allergies.map((a) => (
                <li key={a.name} className="rounded-card bg-high-bg px-3 py-2 text-high">
                  <span className="block text-lg font-semibold break-words">
                    {a.name}
                    {a.severity !== 'mild' ? (
                      <span className="ml-2 inline-block rounded-full border border-high px-2 text-sm font-semibold align-middle">
                        {b.bn(a.severity)} · {b.en(a.severity)}
                      </span>
                    ) : null}
                  </span>
                  {a.reaction ? <span className="block break-words">{a.reaction}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Bi k="noneKnown" className="text-ink-2" />
          )}
        </Section>

        <Section k="conditions">
          {card.conditions.length ? (
            <ul className="space-y-1 text-lg">
              {card.conditions.map((c) => (
                <li key={c.name}>{c.name}</li>
              ))}
            </ul>
          ) : (
            <Bi k="none" className="text-ink-2" />
          )}
        </Section>

        <Section k="medicines">
          {card.medicines.length ? (
            <ul className="space-y-1 text-lg">
              {card.medicines.map((m) => (
                <li key={m} className="break-words">
                  {m}
                </li>
              ))}
            </ul>
          ) : (
            <Bi k="none" className="text-ink-2" />
          )}
        </Section>

        {card.note ? (
          <Section k="note">
            <p className="text-lg font-medium break-words">{card.note}</p>
          </Section>
        ) : null}
        {children}
        <div className="space-y-1 border-t border-line pt-3 text-sm text-ink-2">
          <p lang="bn">
            {b.bn('disclaimer')} {b.bn('updated', updated.bn)}
          </p>
          <p lang="en">
            {b.en('disclaimer')} {b.en('updated', updated.en)}
          </p>
        </div>
      </div>
    </article>
  )
}

function Section({ k, children }: { k: BiKey; children: ReactNode }) {
  const b = useBilingual()
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-ink-2">
        <span lang="bn">{b.bn(k)}</span> · <span lang="en">{b.en(k)}</span>
      </h3>
      {children}
    </section>
  )
}
