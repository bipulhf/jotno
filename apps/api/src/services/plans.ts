import { plans } from '@jotno/db/schema/core'
import { families, members } from '@jotno/db/schema/identity'
import type { PlanLimits } from '@jotno/shared/types/api'
import { count, eq } from 'drizzle-orm'
import { type DbOrTx, db } from '../db'
import { AppError } from '../http/errors'

export type FamilyPlan = { code: string; nameEn: string; nameBn: string; limits: PlanLimits; expiresAt: Date | null }

export async function familyPlan(familyId: string, tx: DbOrTx = db()): Promise<FamilyPlan> {
  const [row] = await tx
    .select({
      code: plans.code,
      nameEn: plans.nameEn,
      nameBn: plans.nameBn,
      limits: plans.limits,
      expiresAt: families.planExpiresAt,
    })
    .from(families)
    .innerJoin(plans, eq(plans.code, families.planCode))
    .where(eq(families.id, familyId))
  if (!row) throw new AppError(404, 'NOT_FOUND', 'family not found')
  return row
}

export async function memberCount(familyId: string, tx: DbOrTx = db()): Promise<number> {
  const [r] = await tx.select({ n: count() }).from(members).where(eq(members.familyId, familyId))
  return r?.n ?? 0
}

/** Throws MEMBER_LIMIT when adding `extra` members would exceed the plan. */
export async function assertMemberCapacity(familyId: string, extra = 1, tx: DbOrTx = db()): Promise<void> {
  const [plan, n] = await Promise.all([familyPlan(familyId, tx), memberCount(familyId, tx)])
  if (n + extra > plan.limits.members) throw new AppError(409, 'MEMBER_LIMIT', 'Member limit reached')
}
