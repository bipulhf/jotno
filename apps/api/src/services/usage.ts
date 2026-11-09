import { families } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { monthPeriod, nextMonthStart } from '@jotno/shared/dates'
import type { UsageDto } from '@jotno/shared/types/records'
import { eq } from 'drizzle-orm'
import type { Actor } from '../authz/actor'
import { db } from '../db'
import { familyPlan, memberCount } from './plans'

/** Usage meters (AI counters arrive in phase 3/4 via `usage_counters`). */
export async function familyUsage(actor: Actor): Promise<UsageDto> {
  const [fam] = await db()
    .select({ storage: families.storageBytes })
    .from(families)
    .where(eq(families.id, actor.familyId))
  const plan = await familyPlan(actor.familyId)
  const now = clock.now()
  const counters = await aiCounters(actor.familyId, monthPeriod(now))
  return {
    storageBytes: fam?.storage ?? 0,
    storageLimitBytes: plan.limits.storage_mb * 1024 * 1024,
    members: await memberCount(actor.familyId),
    membersLimit: plan.limits.members,
    aiUploads: counters.aiUploads,
    aiUploadsLimit: plan.limits.ai_uploads_month,
    aiQuestions: counters.aiQuestions,
    aiQuestionsLimit: plan.limits.ai_questions_month,
    period: monthPeriod(now),
    resetsAt: nextMonthStart(now).toISOString(),
  }
}

/** Replaced in phase 3 by the usage_counters table. */
export let aiCounters: (familyId: string, period: string) => Promise<{ aiUploads: number; aiQuestions: number }> =
  async () => ({ aiUploads: 0, aiQuestions: 0 })
export function setAiCounters(fn: typeof aiCounters): void {
  aiCounters = fn
}
