import { families, members, users } from '@jotno/db/schema/identity'
import { eq } from 'drizzle-orm'
import { db } from '../db'

export type Role = 'owner' | 'admin' | 'member' | 'profile'

/** Who is acting. Built once per request from the session. */
export type Actor = {
  userId: string
  familyId: string
  memberId: string
  role: Role
  isPlatformAdmin: boolean
  locale: 'bn' | 'en'
  mustChangePassword: boolean
  disabled: boolean
}

export const isFamilyAdmin = (a: Pick<Actor, 'role'>) => a.role === 'owner' || a.role === 'admin'

export async function loadActor(userId: string): Promise<Actor | null> {
  const [row] = await db()
    .select({
      userId: users.id,
      locale: users.locale,
      mustChangePassword: users.mustChangePassword,
      isPlatformAdmin: users.isPlatformAdmin,
      userDisabledAt: users.disabledAt,
      memberId: members.id,
      role: members.role,
      familyId: members.familyId,
      familyDisabledAt: families.disabledAt,
    })
    .from(users)
    .innerJoin(members, eq(members.userId, users.id))
    .innerJoin(families, eq(families.id, members.familyId))
    .where(eq(users.id, userId))
  if (!row) return null
  return {
    userId: row.userId,
    familyId: row.familyId,
    memberId: row.memberId,
    role: row.role,
    isPlatformAdmin: row.isPlatformAdmin,
    locale: row.locale,
    mustChangePassword: row.mustChangePassword,
    disabled: Boolean(row.userDisabledAt || row.familyDisabledAt),
  }
}
