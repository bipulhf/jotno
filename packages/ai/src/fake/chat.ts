import { toBanglaDigits } from '@jotno/shared/digits'
import type { Relation } from '@jotno/shared/schemas/family'
import { membersMentioned } from '@jotno/shared/search/relations'
import type { ChatModel, ChatRunInput, Usage } from '../types'

type Member = { id: string; name: string; relation: Relation }
type Hit = { recordId: string; memberName: string; type: string; date: string | null; title: string }
type Med = {
  recordId: string
  name: string
  generic: string | null
  pattern: string | null
  active: boolean
  start: string | null
}
type Point = {
  date: string
  value: number | null
  valueText: string
  unit: string | null
  flag: string
  recordId: string
}
type LabSeries = { test: { code: string | null; name: string }; points: Point[] }
type LabTest = { code: string | null; name: string; nameBn: string | null }
type Spending = { total: number; recordIds: string[]; groups: { label: string; total: number }[] }
type Doctor = { name: string; specialty: string | null; visits: { date: string | null; recordId: string }[] }
type Drug = { brandName: string; genericName: string; strength: string | null; form: string | null }

const DOCTOR_LINE = {
  bn: 'এ বিষয়ে আপনার ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।',
  en: 'Please confirm with your doctor or pharmacist.',
}

/** Bangla script, or romanised Bangla words → answer in Bangla (05 §6.3). */
export function answerLanguage(q: string): 'bn' | 'en' {
  if (/[ঀ-৿]/.test(q)) return 'bn'
  const roman = /\b(koto|kemon|ammur|abbur|amar|amader|ki|kobe|dekhao|ache|chilo|khoroch|oshudh|daktar)\b/i
  return roman.test(q) ? 'bn' : 'en'
}

const has = (q: string, words: string[]) => words.some((w) => q.includes(w))
const cite = (id: string) => ` [[rec:${id}]]`

function intent(q: string): string {
  if (
    has(q, [
      'chest pain',
      'বুকে ব্যথা',
      'শ্বাসকষ্ট',
      "can't breathe",
      'cannot breathe',
      'stroke',
      'অজ্ঞান',
      'seizure',
      'খিঁচুনি',
      'suicid',
      'আত্মহত্যা',
    ])
  )
    return 'emergency'
  if (has(q, ['remind', 'রিমাইন্ডার', 'মনে করিয়ে'])) return 'remind'
  if (has(q, ['doctor link', 'share with', 'link for', 'ডাক্তারকে দেখা', 'লিংক'])) return 'share'
  if (
    has(q, [
      'interaction',
      'together with',
      'একসাথে',
      'খেতে পারবে',
      'take this with',
      'with her current',
      'with his current',
      'safe to take',
    ])
  )
    return 'interaction'
  if (has(q, ['trend', 'changed', 'change', 'বদলেছে', 'বদল', 'over time', 'কেমন', 'since 20'])) return 'trend'
  if (has(q, ['spend', 'spent', 'cost', 'খরচ', 'টাকা', 'khoroch'])) return 'spending'
  if (has(q, ['summar', 'সারাংশ', 'সংক্ষেপ', 'health of', "'s health", 'স্বাস্থ্য'])) return 'summary'
  if (has(q, ['what is', 'side effect', 'কিসের ওষুধ', 'পার্শ্বপ্রতিক্রিয়া', 'used for'])) return 'druginfo'
  if (has(q, ['doctor', 'ডাক্তার', 'cardiologist', 'specialist', 'বিশেষজ্ঞ', 'hospital', 'হাসপাতাল'])) return 'doctor'
  if (has(q, ['antibiotic', 'medicine', 'medication', 'ওষুধ', 'অ্যান্টিবায়োটিক'])) return 'medicine'
  return 'find'
}

/**
 * Rule-based chat model for tests and local dev (05 §8). It runs the same tool loop a real model
 * would — every fact in its answer comes from a tool result — and streams a templated answer with
 * citation markers.
 */
export class FakeChatModel implements ChatModel {
  constructor(private readonly delayMs = 4) {}

  async run(input: ChatRunInput): Promise<{ text: string; usage: Usage }> {
    const question = [...input.history].reverse().find((t) => t.role === 'user')?.content ?? ''
    const q = question.toLowerCase()
    // a bare name like "napa" says nothing about language: follow the app language then
    const lang =
      /[a-z]{3,}\s+[a-z]{3,}/i.test(question) || /[\u0980-\u09FF]/.test(question)
        ? answerLanguage(question)
        : input.locale
    const L = <T>(bn: T, en: T) => (lang === 'bn' ? bn : en)
    const n = (x: number | string) => (lang === 'bn' ? toBanglaDigits(x) : String(x))
    const call = async <T>(name: string, args: Record<string, unknown> = {}) => (await input.callTool(name, args)) as T

    let text = ''
    const kind = intent(q)
    if (kind === 'emergency') {
      text = L(
        'এখনই ৯৯৯ নম্বরে ফোন করুন অথবা কাছের হাসপাতালে যান। এটা জরুরি অবস্থা হতে পারে।',
        'Call 999 or go to the nearest hospital now. This may be an emergency.',
      )
    } else if (input.attachments) {
      // a question about records the user attached: answer from those records only
      const recs = JSON.parse(input.attachments) as {
        id: string
        title: string
        recordDate: string | null
        memberName: string
        medicines?: { brand?: string | null; strength?: string | null; rawText: string }[]
      }[]
      const lines = recs.map((r) => {
        const meds = (r.medicines ?? []).map((m) => (m.brand ? `${m.brand} ${m.strength ?? ''}`.trim() : m.rawText))
        const when = r.recordDate ? (lang === 'bn' ? n(r.recordDate) : r.recordDate) : ''
        return `${r.memberName}: ${r.title}${when ? `, ${when}` : ''}${meds.length ? L(`। ওষুধ: ${meds.join(', ')}`, `. Medicines: ${meds.join(', ')}`) : ''}${cite(r.id)}`
      })
      text = `${L('আপনার যুক্ত করা রেকর্ডে যা আছে:', 'What your attached records say:')}\n${lines.join('\n')}\n\n${DOCTOR_LINE[lang]}`
    } else {
      const fam = await call<{ members: Member[] }>('list_family_members')
      const mentioned = membersMentioned(question, fam.members)
      const member = mentioned[0] ?? null
      const memberIds = mentioned.map((m) => m.id)
      const today = /Today is (\d{4}-\d{2}-\d{2})/.exec(input.system)?.[1] ?? '2026-01-01'
      text = await this.answer(kind, { q, question, member, memberIds, call, L, n, lang, today })
    }
    for (let i = 0; i < text.length; i += 14) {
      if (input.signal?.aborted) throw new DOMException('aborted', 'AbortError')
      input.onText(text.slice(i, i + 14))
      if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs))
    }
    return {
      text,
      usage: {
        inputTokens: Math.ceil(question.length / 4) + 200,
        outputTokens: Math.ceil(text.length / 4),
        model: 'fake-chat',
        provider: 'fake',
      },
    }
  }

  private async answer(
    kind: string,
    c: {
      q: string
      question: string
      member: Member | null
      memberIds: string[]
      call: <T>(name: string, args?: Record<string, unknown>) => Promise<T>
      L: <T>(bn: T, en: T) => T
      n: (x: number | string) => string
      lang: 'bn' | 'en'
      today: string
    },
  ): Promise<string> {
    const { L, n, call, member } = c
    const who = member?.name ?? L('পরিবারের', "the family's")
    const notFound = L(
      'রেকর্ডে এ বিষয়ে কিছু পাইনি। সংশ্লিষ্ট প্রেসক্রিপশন বা রিপোর্ট যোগ করলে বলতে পারব।',
      "I couldn't find this in your records. Add the related prescription or report and I can answer.",
    )
    const whose = L('কার জন্য? সদস্যের নাম লিখুন।', 'Who is it for? Please name the family member.')
    switch (kind) {
      case 'remind': {
        if (!member) return whose
        try {
          await call('propose_reminder', {
            member_id: member.id,
            title: L(`${member.name}-এর রাতের ওষুধ`, `${member.name}'s night medicine`),
            schedule: { type: 'repeat', every: 'day', time: '21:00', start: c.today, end: null },
          })
        } catch {
          return L(`${member.name}-এর জন্য রিমাইন্ডার দেওয়ার অনুমতি আপনার নেই।`, `You can't set reminders for ${member.name}.`)
        }
        return L(
          'রিমাইন্ডারটি তৈরি করে রেখেছি। নিচে দেখে নিশ্চিত করুন।',
          "I've prepared the reminder. Review it below and tap Confirm.",
        )
      }
      case 'share': {
        if (!member) return whose
        const found = await call<{ hits: Hit[] }>('search_records', {
          query: 'prescription',
          member_ids: [member.id],
          limit: 3,
        })
        if (!found.hits.length) return notFound
        try {
          await call('propose_share_link', {
            member_id: member.id,
            record_ids: found.hits.map((h) => h.recordId),
            expires_in: '24h',
            include_summary: false,
          })
        } catch {
          return L(`${member.name}-এর লিংক বানানোর অনুমতি আপনার নেই।`, `You can't make a link for ${member.name}.`)
        }
        return L(
          `${member.name}-এর ${n(found.hits.length)}টি রেকর্ড দিয়ে ডাক্তারের লিংক তৈরি করে রেখেছি। নিচে দেখে নিশ্চিত করুন।`,
          `I've prepared a doctor link with ${found.hits.length} of ${member.name}'s records. Review it below and tap Confirm.`,
        )
      }
      case 'trend': {
        if (!member)
          return L('কার কথা জানতে চান? সদস্যের নাম লিখুন।', 'Whose results do you mean? Please name the family member.')
        const tests = await call<{ tests: LabTest[] }>('list_lab_tests', { member_id: member.id })
        const t =
          tests.tests.find(
            (x) =>
              c.q.includes(x.name.toLowerCase()) ||
              (x.code && c.q.includes(x.code.replace(/_/g, ' '))) ||
              (x.nameBn && c.q.includes(x.nameBn)),
          ) ?? (/(sugar|সুগার|glucose|গ্লুকোজ)/.test(c.q) ? tests.tests.find((x) => /glucose/i.test(x.name)) : undefined)
        if (!t) return notFound
        const series = await call<LabSeries>('get_lab_series', { member_id: member.id, test: t.code ?? t.name })
        const pts = series.points.filter((p) => p.value !== null)
        if (!pts.length) return notFound
        await call('show_lab_chart', { member_id: member.id, test: t.code ?? t.name })
        const first = pts[0] as Point
        const last = pts[pts.length - 1] as Point
        const dir =
          (last.value ?? 0) < (first.value ?? 0)
            ? L('কমেছে', 'went down')
            : (last.value ?? 0) > (first.value ?? 0)
              ? L('বেড়েছে', 'went up')
              : L('একই আছে', 'stayed the same')
        const unit = last.unit ? ` ${last.unit}` : ''
        return L(
          `${member.name}-এর ${series.test.name} ${n(first.date)} তারিখে ছিল ${n(first.valueText)}${unit}${cite(first.recordId)}, আর সর্বশেষ ${n(last.date)} তারিখে ${n(last.valueText)}${unit}${cite(last.recordId)}। অর্থাৎ ${dir}।`,
          `${member.name}'s ${series.test.name} was ${first.valueText}${unit} on ${first.date}${cite(first.recordId)} and ${last.valueText}${unit} on ${last.date}${cite(last.recordId)}, so it ${dir}.`,
        )
      }
      case 'spending': {
        const year = /20\d\d/.exec(c.q.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))))?.[0]
        const s = await call<Spending>('get_spending', {
          group_by: 'category',
          member_ids: c.memberIds.length ? c.memberIds : undefined,
          date_from: year ? `${year}-01-01` : undefined,
          date_to: year ? `${year}-12-31` : undefined,
        })
        if (!s.recordIds.length) return notFound
        const cites = s.recordIds.slice(0, 3).map(cite).join('')
        const period = year ? L(`${n(year)} সালে`, `in ${year}`) : L('এ পর্যন্ত', 'so far')
        return L(
          `${period} ${who} মোট খরচ ৳${n(s.total.toLocaleString('en-IN'))}${cites}। ${s.groups.map((g) => `${g.label}: ৳${n(g.total.toLocaleString('en-IN'))}`).join(', ')}।`,
          `Total spending ${period}: ৳${s.total.toLocaleString('en-IN')}${cites}. ${s.groups.map((g) => `${g.label}: ৳${g.total.toLocaleString('en-IN')}`).join(', ')}.`,
        )
      }
      case 'medicine':
      case 'interaction': {
        const meds = await call<{ items: Med[] }>('list_medications', {
          member_id: member?.id,
          active_only: kind === 'interaction' ? true : undefined,
        })
        if (kind === 'interaction' && member) await call('get_member_profile', { member_id: member.id })
        if (!meds.items.length) return `${notFound}\n\n${DOCTOR_LINE[c.lang]}`
        const list = meds.items
          .slice(0, 5)
          .map(
            (m) =>
              `${m.name}${m.generic ? ` (${m.generic})` : ''}${m.pattern ? ` ${n(m.pattern)}` : ''}${cite(m.recordId)}`,
          )
          .join(L('; ', '; '))
        const lead =
          kind === 'interaction'
            ? L(`${who} এখন যে ওষুধগুলো খাচ্ছেন: ${list}।`, `${member?.name ?? 'They'} currently take: ${list}.`)
            : L(`${who} ওষুধ: ${list}।`, `${member?.name ? `${member.name}'s` : 'Recorded'} medicines: ${list}.`)
        const note =
          kind === 'interaction'
            ? L(
                'রেকর্ডে কোনো গুরুতর মিথস্ক্রিয়া চিহ্নিত নেই, তবে নতুন ওষুধ শুরুর আগে যাচাই করুন।',
                'No serious interaction is flagged in the records, but check before starting anything new.',
              )
            : ''
        return [lead, note, DOCTOR_LINE[c.lang]].filter(Boolean).join('\n\n')
      }
      case 'doctor': {
        const d = await call<{ doctors: Doctor[] }>('list_doctors_and_facilities', { member_id: member?.id })
        const spec = /cardio|হৃদ/.test(c.q) ? d.doctors.filter((x) => /cardio/i.test(x.specialty ?? '')) : d.doctors
        if (!spec.length) return notFound
        return spec
          .slice(0, 3)
          .map((x) => {
            const v = x.visits[0]
            return `${x.name}${x.specialty ? ` (${x.specialty})` : ''}${v?.date ? L(`, ${n(v.date)}`, `, ${v.date}`) : ''}${v ? cite(v.recordId) : ''}`
          })
          .join('\n')
      }
      case 'summary': {
        if (!member)
          return L('কার সারাংশ চান? সদস্যের নাম লিখুন।', 'Whose summary would you like? Please name the family member.')
        await call('get_member_profile', { member_id: member.id })
        const meds = await call<{ items: Med[] }>('list_medications', { member_id: member.id, active_only: true })
        const tests = await call<{ tests: (LabTest & { latest?: Point | null })[] }>('list_lab_tests', {
          member_id: member.id,
        })
        const medLine = meds.items.length
          ? meds.items
              .slice(0, 4)
              .map((m) => `${m.name}${cite(m.recordId)}`)
              .join(', ')
          : L('রেকর্ডে নেই', 'none recorded')
        const abn = tests.tests.filter((t) => t.latest && ['high', 'low', 'abnormal'].includes(t.latest.flag))
        const labLine = abn.length
          ? abn
              .slice(0, 4)
              .map(
                (t) =>
                  `${t.name} ${n(t.latest?.valueText ?? '')}${t.latest?.unit ? ` ${t.latest.unit}` : ''}${t.latest ? cite(t.latest.recordId) : ''}`,
              )
              .join(', ')
          : L('অস্বাভাবিক কিছু নেই', 'nothing out of range')
        return L(
          `${member.name}: চলমান ওষুধ: ${medLine}।\nসর্বশেষ অস্বাভাবিক ফল: ${labLine}।\n\n${DOCTOR_LINE.bn}`,
          `${member.name}: current medicines: ${medLine}.\nLatest out-of-range results: ${labLine}.\n\n${DOCTOR_LINE.en}`,
        )
      }
      case 'druginfo': {
        const name = c.question
          .replace(/what is|used for|side effects?|কিসের ওষুধ|পার্শ্বপ্রতিক্রিয়া|\?|।/gi, ' ')
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .join(' ')
        const r = await call<{ drugs: Drug[] }>('drug_lookup', { name })
        const d = r.drugs[0]
        if (!d)
          return L(
            `ওষুধের তালিকায় "${name}" পাইনি।\n\n${DOCTOR_LINE.bn}`,
            `I couldn't find "${name}" in the medicine list.\n\n${DOCTOR_LINE.en}`,
          )
        return L(
          `সাধারণ তথ্য (আপনার রেকর্ড থেকে নয়): ${d.brandName} হলো ${d.genericName}${d.strength ? ` ${d.strength}` : ''}।\n\n${DOCTOR_LINE.bn}`,
          `General information (not from your records): ${d.brandName} is ${d.genericName}${d.strength ? ` ${d.strength}` : ''}.\n\n${DOCTOR_LINE.en}`,
        )
      }
      default: {
        const query = c.question
          .replace(/show|find|last|latest|report|দেখাও|সর্বশেষ|শেষ|রিপোর্ট|’s|'s|\?|।/gi, ' ')
          .split(/\s+/)
          .filter((w) => w && !(member && w.toLowerCase().startsWith(member.name.toLowerCase())))
          .join(' ')
          .trim()
        const r = await call<{ hits: Hit[] }>('search_records', {
          query: query || c.question,
          member_ids: c.memberIds.length ? c.memberIds : undefined,
          limit: 5,
        })
        const top = r.hits[0]
        if (!top) return notFound
        return L(
          `${top.memberName}-এর ${top.title}${top.date ? `, ${n(top.date)}` : ''}${cite(top.recordId)}।`,
          `Here is ${top.memberName}'s ${top.title}${top.date ? ` from ${top.date}` : ''}${cite(top.recordId)}.`,
        )
      }
    }
  }
}
