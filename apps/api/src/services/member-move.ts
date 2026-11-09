import { members } from '@jotno/db/schema/identity'
import { eq } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import type { Tx } from '../db'

/**
 * Tables that carry a denormalised `family_id` for rows owned by a member.
 * Each later phase registers its tables here so a member move (invitation accept, leave, removal)
 * re-scopes every row in one transaction (04 "Data lifecycle rules").
 */
type Scoped = { table: PgTable; familyCol: PgColumn; memberCol: PgColumn }
const scoped: Scoped[] = []

export function registerMemberScopedTable(entry: Scoped): void {
  scoped.push(entry)
}

export function memberScopedTables(): readonly Scoped[] {
  return scoped
}

/** Hooks for extra work during a move (copy doctors, revoke shares, recompute storage…). */
type MoveHook = (
  tx: Tx,
  move: { memberId: string; fromFamilyId: string; toFamilyId: string; userId: string | null },
) => Promise<void>
const hooks: MoveHook[] = []
export function registerMoveHook(hook: MoveHook): void {
  hooks.push(hook)
}

export async function moveMember(
  tx: Tx,
  move: { memberId: string; fromFamilyId: string; toFamilyId: string; userId: string | null },
  memberPatch: Partial<typeof members.$inferInsert> = {},
): Promise<void> {
  await tx
    .update(members)
    .set({ familyId: move.toFamilyId, ...memberPatch })
    .where(eq(members.id, move.memberId))
  for (const s of scoped) {
    await tx
      .update(s.table)
      .set({ [s.familyCol.name]: move.toFamilyId } as never)
      .where(eq(s.memberCol, move.memberId))
  }
  for (const h of hooks) await h(tx, move)
}
