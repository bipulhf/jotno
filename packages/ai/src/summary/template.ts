import type { SummaryInput } from '../types'

const NR = 'Not recorded'
const cell = (s: string | null | undefined) => (s ? s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim() : '—')

/**
 * The doctor summary laid out exactly as 05 §7 asks, from facts only. The fake provider returns it as is;
 * it is also the shape the Claude prompt asks for.
 */
export function templateSummary(i: SummaryInput): string {
  const p = i.patient
  const out: string[] = ['## Patient']
  out.push(
    [
      `**${cell(p.name)}**`,
      p.age !== null ? `${p.age} y` : null,
      p.sex,
      p.bloodGroup && p.bloodGroup !== 'unknown' ? `Blood group ${p.bloodGroup}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
  )
  out.push('', '## Allergies', i.allergies.length ? i.allergies.map((a) => `- ${a}`).join('\n') : NR)
  out.push('', '## Known conditions', i.conditions.length ? i.conditions.map((c) => `- ${c}`).join('\n') : NR)
  out.push('', '## Current medicines')
  if (i.medicines.length) {
    out.push('| Medicine | Strength | Pattern | Since |', '|---|---|---|---|')
    for (const m of i.medicines)
      out.push(`| ${cell(m.name)} | ${cell(m.strength)} | ${cell(m.pattern)} | ${cell(m.since)} |`)
  } else out.push(NR)
  out.push('', '## Recent findings')
  out.push(
    i.abnormalLabs.length
      ? i.abnormalLabs
          .map(
            (l) =>
              `- ${l.date}: ${cell(l.test)} ${cell(l.value)} (${l.flag}${l.range ? `; ref ${cell(l.range)}` : ''})`,
          )
          .join('\n')
      : NR,
  )
  out.push('', '## Recent visits')
  out.push(
    i.visits.length
      ? i.visits
          .map(
            (v) =>
              `- ${v.date}: ${[v.doctor, v.specialty].filter(Boolean).map(cell).join(', ') || 'Doctor not recorded'}${v.diagnosis ? ` — ${cell(v.diagnosis)}` : ''}`,
          )
          .join('\n')
      : NR,
  )
  return out.join('\n')
}
