import { clock } from '@jotno/shared/clock'
import { LIFETIME_PERIOD, usagePeriod } from '@jotno/shared/plan-limits'
import { sql as dsql } from 'drizzle-orm'
import { sql, type Tx } from '../db'
import { familyPlan } from './plans'
import { setAiCounters } from './usage'

export type Counter = 'ai_uploads' | 'ai_questions'

const LIMIT_KEY: Record<Counter, 'ai_uploads_month' | 'ai_questions_month'> = {
  ai_uploads: 'ai_uploads_month',
  ai_questions: 'ai_questions_month',
}

/** The counters row the family's plan counts in now: this month, or the lifetime row (plan-limits.ts). */
async function currentPeriod(
  familyId: string,
): Promise<{ period: string; limits: Awaited<ReturnType<typeof familyPlan>>['limits'] }> {
  const plan = await familyPlan(familyId)
  return { period: usagePeriod(plan.limits, clock.now()), limits: plan.limits }
}

/**
 * Atomically take `n` units of a quota (04 usage_counters): insert-or-increment guarded by the limit in the same
 * statement, counted per month or over the plan's lifetime. Returns false (taking nothing) when they don't fit.
 */
export async function takeQuota(familyId: string, counter: Counter, n = 1): Promise<boolean> {
  const { period, limits } = await currentPeriod(familyId)
  const limit = limits[LIMIT_KEY[counter]]
  if (n > limit) return false
  const col = sql()(counter)
  const rows = await sql()<{ n: number }[]>`
    insert into usage_counters (family_id, period, ${col}) values (${familyId}, ${period}, ${n})
    on conflict (family_id, period) do update set ${col} = usage_counters.${col} + ${n}
    where usage_counters.${col} + ${n} <= ${limit}
    returning ${col} as n`
  return rows.length > 0
}

/** Give `n` units back (model call failed before producing output, or an upload that never started). */
export async function refundQuota(familyId: string, counter: Counter, n = 1): Promise<void> {
  const { period } = await currentPeriod(familyId)
  const col = sql()(counter)
  await sql()`update usage_counters set ${col} = greatest(0, ${col} - ${n}) where family_id = ${familyId} and period = ${period}`
}

/**
 * When a person moves between families, the lifetime allowance already used goes with them (added to what the
 * destination has used). Otherwise leaving and joining would hand out a fresh free allowance each time.
 */
export async function carryLifetimeUsage(tx: Tx, fromFamilyId: string, toFamilyId: string): Promise<void> {
  await tx.execute(dsql`
    insert into usage_counters (family_id, period, ai_uploads, ai_questions)
    select ${toFamilyId}::uuid, period, ai_uploads, ai_questions
    from usage_counters where family_id = ${fromFamilyId}::uuid and period = ${LIFETIME_PERIOD}
    on conflict (family_id, period) do update set
      ai_uploads = usage_counters.ai_uploads + excluded.ai_uploads,
      ai_questions = usage_counters.ai_questions + excluded.ai_questions`)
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
