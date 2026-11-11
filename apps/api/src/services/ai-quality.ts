import { extractionReviews } from '@jotno/db/schema/ai'
import { clock } from '@jotno/shared/clock'
import { type Confirmed, compareReview } from '@jotno/shared/extraction/corrections'
import type { ReviewDraft } from '@jotno/shared/types/review'
import { db } from '../db'
import { logger } from '../logger'

/**
 * After a person confirms an AI draft: count, per part of the reading, how much they changed (admin → AI shows the
 * rates by model and prompt version). Only counts are saved; a failure here never blocks the confirm.
 */
export async function recordCorrections(
  rec: { familyId: string; extraction: unknown; extractionMeta: unknown },
  confirmed: Confirmed,
): Promise<void> {
  const meta = (rec.extractionMeta ?? {}) as { model?: string; promptVersion?: string | null }
  const draft = rec.extraction as ReviewDraft | null
  if (!draft || !meta.model) return
  try {
    await db()
      .insert(extractionReviews)
      .values({
        familyId: rec.familyId,
        model: meta.model,
        promptVersion: meta.promptVersion ?? null,
        recordType: confirmed.type,
        fields: compareReview(draft, confirmed),
        createdAt: clock.now(),
      })
  } catch (e) {
    logger().warn('correction stats failed', { err: e instanceof Error ? e.message : 'error' })
  }
}
