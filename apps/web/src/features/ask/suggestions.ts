import type { MemberDto } from '@jotno/shared/types/api'

/** Four personalised starter questions in the UI language (02 §6.7), using real member names. */
export function suggestedQuestions(
  members: Pick<MemberDto, 'name' | 'relation'>[],
  t: (key: string, vars?: Record<string, string | number>) => string,
): string[] {
  const pick = (...rels: string[]) => members.find((m) => rels.includes(m.relation))
  const elder = pick('mother', 'father', 'grandmother', 'grandfather') ?? pick('spouse') ?? members[0]
  const other = pick('father', 'mother', 'spouse', 'son', 'daughter')
  const second = other && other !== elder ? other : (members.find((m) => m !== elder) ?? elder)
  if (!elder) return [t('ask.suggest.spending')]
  return [
    t('ask.suggest.lastSugar', { name: elder.name }),
    t('ask.suggest.medicines', { name: (second ?? elder).name }),
    t('ask.suggest.spending'),
    t('ask.suggest.doctor', { name: (second ?? elder).name }),
  ]
}
