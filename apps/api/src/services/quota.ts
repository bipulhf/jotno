import { clock } from '@jotno/shared/clock'
import { monthPeriod } from '@jotno/shared/dates'
import { sql } from '../db'
import { familyPlan } from './plans'
import { setAiCounters } from './usage'

export type Counter = 'ai_uploads' | 'ai_questions'

const LIMIT_KEY: Record<Counter, 'ai_uploads_month' | 'ai_questions_month'> = {
  ai_uploads: 'ai_uploads_month',
  ai_questions: 'ai_questions_month',
}

/**
 * Atomically take one unit of a monthly quota (04 usage_counters): insert-or-increment guarded by the limit
 * in the same statement. Returns false when the limit is reached.
 */
export async function takeQuota(familyId: string, counter: Counter): Promise<boolean> {
  const plan = await familyPlan(familyId)
  const limit = plan.limits[LIMIT_KEY[counter]]
  const period = monthPeriod(clock.now())
  const col = sql()(counter)
  const rows = await sql()<{ n: number }[]>`
    insert into usage_counters (family_id, period, ${col}) values (${familyId}, ${period}, 1)
    on conflict (family_id, period) do update set ${col} = usage_counters.${col} + 1
    where usage_counters.${col} < ${limit}
    returning ${col} as n`
  if (rows.length === 0) return false
  if ((rows[0]?.n ?? 0) > limit) {
    await refundQuota(familyId, counter)
    return false
  }
  return true
}

/** Give one unit back (model call failed before producing output). */
export async function refundQuota(familyId: string, counter: Counter): Promise<void> {
  const col = sql()(counter)
  await sql()`update usage_counters set ${col} = greatest(0, ${col} - 1) where family_id = ${familyId} and period = ${monthPeriod(clock.now())}`
}

export async function readCounters(
  familyId: string,
  period: string,
): Promise<{ aiUploads: number; aiQuestions: number }> {
  const [r] = await sql()<
    { ai_uploads: number; ai_questions: number }[]
  >`select ai_uploads, ai_questions from usage_counters where family_id = ${familyId} and period = ${period}`
  return { aiUploads: r?.ai_uploads ?? 0, aiQuestions: r?.ai_questions ?? 0 }
}

export function installQuotaCounters(): void {
  setAiCounters(readCounters)
}
