/**
 * Re-match the medicines of documents still waiting for review against the current medicine list and
 * matching rules (after the list or the matcher changed). Only medicines the matcher did not pick, or picked
 * as a close match, are looked at again; nothing the user confirmed is touched. Prints counts only.
 *
 *   bun --env-file=… run apps/api/src/scripts/rematch-drafts.ts
 */
import { records } from '@jotno/db/schema/records'
import { lowConfidenceList } from '@jotno/shared/extraction/post'
import type { ReviewDraft } from '@jotno/shared/types/review'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { matchMedicine } from '../services/extraction'

const pending = await db()
  .select({ id: records.id, extraction: records.extraction })
  .from(records)
  .where(eq(records.status, 'needs_review'))

let drafts = 0
let rematched = 0
for (const r of pending) {
  const draft = r.extraction as unknown as ReviewDraft | null
  if (!draft?.medicines?.length) continue
  let changed = false
  const medicines = []
  for (const m of draft.medicines) {
    if (m.drugId && !m.closeMatch) {
      medicines.push(m)
      continue
    }
    // a close pick kept the matched brand in `brand`; match from the line as written instead
    const res = await matchMedicine({
      rawText: m.rawText,
      brand: m.drugId ? null : (m.brand ?? null),
      genericGuess: m.drugId ? null : (m.generic ?? null),
      strength: m.strength ?? null,
      form: m.form ?? null,
    })
    const next = {
      ...m,
      drugId: res.match?.id ?? null,
      brand: res.match?.brandName ?? m.brand ?? null,
      generic: res.match?.genericName ?? m.generic ?? null,
      form: m.form ?? res.match?.form ?? null,
      matched: Boolean(res.match),
      closeMatch: res.close || undefined,
      addedOnline: res.addedOnline || undefined,
      suggestions: res.suggestions,
    }
    if (next.drugId !== m.drugId || next.closeMatch !== m.closeMatch) {
      changed = true
      rematched++
    }
    medicines.push(next)
  }
  if (!changed) continue
  const checks = lowConfidenceList({
    fieldConfidence: Object.entries(draft.fieldConfidence ?? {}).map(([path, confidence]) => ({ path, confidence })),
    medicines: medicines.map((m) => ({ confidence: m.confidence, matched: m.matched, close: m.closeMatch === true })),
    tests: draft.tests ?? [],
    dateMissing: draft.recordDate === null,
  })
  await db()
    .update(records)
    .set({ extraction: { ...draft, medicines, checks } as unknown as Record<string, unknown> })
    .where(eq(records.id, r.id))
  drafts++
}
console.log(
  `rematch: ${pending.length} drafts waiting for review, ${drafts} updated, ${rematched} medicines re-matched`,
)
process.exit(0)
