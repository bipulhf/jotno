import { formatDate } from '@jotno/shared/format'
import type { PublicEmergencyDto } from '@jotno/shared/types/sharing'
import { AlertTriangle, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '~/i18n/context'

/**
 * The emergency card (01 §10, 02 §6.14): large type, red-accent header, every label in Bangla and English
 * (a stranger may read either), emergency contacts first with call buttons.
 */
export function EmergencyCard({ card, children }: { card: PublicEmergencyDto; children?: ReactNode }) {
  const { t, locale } = useI18n()
  const sexAge = [
    card.age !== null ? t('emergency.bi.age', { n: card.age }) : null,
    card.sex ? t(`emergency.bi.sex.${card.sex}`) : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <article className="overflow-hidden rounded-card border-2 border-high bg-surface" aria-labelledby="em-name">
      <header className="flex items-center gap-2 bg-high px-4 py-2.5 text-surface">
        <AlertTriangle size={22} aria-hidden className="shrink-0" />
        <p className="font-heading text-md font-semibold">{t('emergency.bi.title')}</p>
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
            {sexAge ? <p className="mt-0.5 text-lg text-ink-2">{sexAge}</p> : null}
          </div>
          <div className="shrink-0 rounded-card border-2 border-high px-3 py-1.5 text-center">
            <p className="text-xs font-medium text-ink-2">{t('emergency.bi.blood')}</p>
            <p className="font-heading text-2xl leading-none font-bold text-high tabular">
              {card.bloodGroup === 'unknown' ? '?' : card.bloodGroup}
            </p>
          </div>
        </div>

        <Section title={t('emergency.bi.contacts')}>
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
            <p className="text-ink-2">{t('emergency.bi.none')}</p>
          )}
        </Section>

        <Section title={t('emergency.bi.allergies')}>
          {card.allergies.length ? (
            <ul className="flex flex-wrap gap-2">
              {card.allergies.map((a) => (
                <li key={a.name} className="rounded-full bg-high-bg px-3 py-1 text-lg font-semibold text-high">
                  {a.name}
                  {a.reaction ? <span className="font-normal"> — {a.reaction}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">{t('emergency.bi.noneKnown')}</p>
          )}
        </Section>

        <Section title={t('emergency.bi.conditions')}>
          {card.conditions.length ? (
            <ul className="space-y-1 text-lg">
              {card.conditions.map((c) => (
                <li key={c.name}>{c.name}</li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">{t('emergency.bi.none')}</p>
          )}
        </Section>

        <Section title={t('emergency.bi.medicines')}>
          {card.medicines.length ? (
            <ul className="space-y-1 text-lg">
              {card.medicines.map((m) => (
                <li key={m} className="break-words">
                  {m}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">{t('emergency.bi.none')}</p>
          )}
        </Section>

        {card.note ? (
          <Section title={t('emergency.bi.note')}>
            <p className="text-lg font-medium break-words">{card.note}</p>
          </Section>
        ) : null}
        {children}
        <p className="border-t border-line pt-3 text-sm text-ink-2">
          {t('emergency.bi.disclaimer', { date: formatDate(card.updatedAt, locale) })}
        </p>
      </div>
    </article>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-ink-2">{title}</h3>
      {children}
    </section>
  )
}
