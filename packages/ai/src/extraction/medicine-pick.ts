import { z } from 'zod'
import type { MedicinePickItem } from '../types'
import { toStrictSchema } from './json-schema'

/** The model's answer for the second look: per line, the 1-based number of a candidate or null. */
export const MedicinePicks = z.object({
  picks: z.array(z.object({ line: z.number().int(), choice: z.number().int().nullable() })),
})
export type MedicinePicks = z.infer<typeof MedicinePicks>

export function medicinePickJsonSchema(): Record<string, unknown> {
  return toStrictSchema(z.toJSONSchema(MedicinePicks, { target: 'draft-7' })) as Record<string, unknown>
}

/** The question text: each unsure line with its numbered candidates. */
export function medicinePickText(items: MedicinePickItem[]): string {
  return items
    .map(
      (it, i) =>
        `Line ${i + 1}: first read as "${it.rawText}"\n${it.candidates.map((c, j) => `  ${j + 1}. ${c}`).join('\n')}`,
    )
    .join('\n\n')
}

/**
 * Candidate index (0-based) chosen for each item, or null. Answers for unknown lines, numbers outside the
 * list and repeated lines are ignored, so a confused answer can only leave a line as it was.
 */
export function readPicks(items: MedicinePickItem[], answer: MedicinePicks): (number | null)[] {
  const out: (number | null)[] = items.map(() => null)
  const seen = new Set<number>()
  for (const p of answer.picks) {
    const i = p.line - 1
    const item = items[i]
    if (!item || seen.has(i)) continue
    seen.add(i)
    if (p.choice !== null && p.choice >= 1 && p.choice <= item.candidates.length) out[i] = p.choice - 1
  }
  return out
}
