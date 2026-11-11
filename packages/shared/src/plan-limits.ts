import { monthPeriod } from './dates'
import type { PlanLimits } from './types/api'

/** `usage_counters.period` of the one row that counts a lifetime allowance (it is never a real month). */
export const LIFETIME_PERIOD = '0000-00'

export type QuotaPeriod = 'month' | 'lifetime'

/**
 * How a plan's AI allowances are counted: per calendar month (Asia/Dhaka), or once for the family's whole life on
 * the plan. A lifetime plan also stops new uploads when its document allowance is used (no file-only uploads).
 */
export const quotaPeriod = (limits: Pick<PlanLimits, 'quota_period'>): QuotaPeriod =>
  limits.quota_period === 'lifetime' ? 'lifetime' : 'month'

/** The usage_counters row a plan's allowances are counted in at `now`. */
export const usagePeriod = (limits: Pick<PlanLimits, 'quota_period'>, now: Date): string =>
  quotaPeriod(limits) === 'lifetime' ? LIFETIME_PERIOD : monthPeriod(now)
