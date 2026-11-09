import { localizeDigits } from '@jotno/shared/digits'
import { banglaDayPeriod } from '@jotno/shared/format'
import { dhakaDate, dhakaTime } from '@jotno/shared/reminders/schedule'
import type { ReminderKind } from '@jotno/shared/types/reminders'

type Locale = 'bn' | 'en'

const TIMING: Record<string, Record<Locale, string>> = {
  before_meal: { bn: 'খাবারের আগে', en: 'before meal' },
  after_meal: { bn: 'খাবারের পরে', en: 'after meal' },
  empty_stomach: { bn: 'খালি পেটে', en: 'on an empty stomach' },
  bedtime: { bn: 'ঘুমানোর আগে', en: 'at bedtime' },
}
const FORM: Record<string, Record<Locale, string>> = {
  tablet: { bn: 'ট্যাবলেট', en: 'tablet' },
  capsule: { bn: 'ক্যাপসুল', en: 'capsule' },
  syrup: { bn: 'চামচ', en: 'spoon' },
  suspension: { bn: 'চামচ', en: 'spoon' },
  drops: { bn: 'ফোঁটা', en: 'drops' },
}

/** "সকাল ৮:০০" / "8:00 AM" (Asia/Dhaka). */
export function clockText(at: Date, locale: Locale): string {
  const [h = 0, m = 0] = dhakaTime(at).split(':').map(Number)
  if (locale === 'bn')
    return `${banglaDayPeriod(h)} ${localizeDigits(`${h % 12 || 12}:${String(m).padStart(2, '0')}`, 'bn')}`
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

export type ContentInput = {
  kind: ReminderKind
  title: string
  body: string | null
  memberName: string
  at: Date
  medicine?: { name: string; form: string | null; timing: string; amount: string | null } | null
  followUp?: { dueDate: string; doctor: string | null } | null
  vaccineLabel?: Record<Locale, string> | null
}

/** Notification title/body for one recipient (01 §8): "💊 Ammu — Seclo 20 mg" · "1 capsule · before meal · 8:00 AM". */
export function reminderContent(c: ContentInput, locale: Locale): { title: string; body: string } {
  const time = clockText(c.at, locale)
  if (c.kind === 'medicine' && c.medicine) {
    const form = c.medicine.form ? FORM[c.medicine.form.toLowerCase()]?.[locale] : null
    const amount = c.medicine.amount
      ? locale === 'bn'
        ? `${localizeDigits(c.medicine.amount, 'bn')}${form ? ` ${form}` : 'টি'}`
        : `${c.medicine.amount} ${form ?? 'dose'}`
      : null
    const timing = TIMING[c.medicine.timing]?.[locale] ?? null
    return {
      title: `💊 ${c.memberName} — ${c.medicine.name}`,
      body: [amount, timing, time].filter(Boolean).join(' · '),
    }
  }
  if (c.kind === 'follow_up' && c.followUp) {
    const tomorrow = c.followUp.dueDate > dhakaDate(c.at)
    const when = locale === 'bn' ? (tomorrow ? 'আগামীকাল' : 'আজ') : tomorrow ? 'Tomorrow' : 'Today'
    const what = locale === 'bn' ? 'ডাক্তারের কাছে আবার যাওয়ার দিন' : 'doctor follow-up'
    return {
      title: `🩺 ${c.memberName} — ${what}`,
      body: [when, c.followUp.doctor].filter(Boolean).join(' · '),
    }
  }
  if (c.kind === 'follow_up') {
    return { title: `🩺 ${c.memberName} — ${c.title}`, body: [c.body, time].filter(Boolean).join(' · ') }
  }
  if (c.kind === 'vaccine') {
    const label = c.vaccineLabel?.[locale] ?? c.title
    return {
      title: `💉 ${c.memberName} — ${label}`,
      body: locale === 'bn' ? 'আগামীকাল টিকা দেওয়ার দিন' : 'Vaccine due tomorrow',
    }
  }
  return { title: `🔔 ${c.title}`, body: [c.body, `${c.memberName} · ${time}`].filter(Boolean).join(' · ') }
}
