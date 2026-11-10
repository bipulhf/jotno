import { families, members, sessions, users } from '@jotno/db/schema/identity'
import { pushSubscriptions } from '@jotno/db/schema/notifications'
import { clock } from '@jotno/shared/clock'
import { toLatinDigits } from '@jotno/shared/digits'
import { ADMIN_USERS_PAGE_SIZE } from '@jotno/shared/schemas/admin'
import type { AdminUserDetail, AdminUserPage, AdminUserRow } from '@jotno/shared/types/admin'
import { and, asc, count, desc, eq, gt, ilike, isNull, or, type SQL, sql } from 'drizzle-orm'
import { db } from '../db'
import { notFound } from '../http/errors'

/**
 * Platform admin — login accounts. Reads only accounts, their family membership (role, family name and
 * plan), sessions and push subscription counts: never a member's health fields, records or chats.
 */

/** A timestamp as an ISO string straight from SQL (aggregates bypass the column decoders). */
export const isoOf = (expr: SQL) =>
  sql<string | null>`to_char(${expr} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`

const lastSeenSub = () =>
  db()
    .select({ userId: sessions.userId, at: sql<string>`max(${sessions.lastSeenAt})`.as('last_seen_at') })
    .from(sessions)
    .groupBy(sessions.userId)
    .as('ls')

function userQuery(where: SQL | undefined) {
  const ls = lastSeenSub()
  return db()
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      email: users.email,
      isPlatformAdmin: users.isPlatformAdmin,
      userDisabledAt: users.disabledAt,
      createdAt: users.createdAt,
      lastSeenAt: isoOf(sql`${ls.at}`),
      familyId: families.id,
      familyName: families.name,
      familyDisabledAt: families.disabledAt,
      role: members.role,
      planCode: families.planCode,
      planExpiresAt: families.planExpiresAt,
    })
    .from(users)
    .leftJoin(members, eq(members.userId, users.id))
    .leftJoin(families, eq(families.id, members.familyId))
    .leftJoin(ls, eq(ls.userId, users.id))
    .where(where)
}

type UserQueryRow = Awaited<ReturnType<typeof userQuery>>[number]

const toUserRow = (r: UserQueryRow): AdminUserRow => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  email: r.email,
  isPlatformAdmin: r.isPlatformAdmin,
  disabled: r.userDisabledAt !== null || r.familyDisabledAt != null,
  createdAt: r.createdAt.toISOString(),
  lastSeenAt: r.lastSeenAt,
  familyId: r.familyId,
  familyName: r.familyName,
  role: r.role,
  planCode: r.planCode,
  planExpiresAt: r.planExpiresAt?.toISOString() ?? null,
})

/** Name, member display name, email, family name, or phone digits (local, +880 or Bangla digits). */
function searchWhere(q: string): SQL | undefined {
  const term = q.trim()
  if (!term) return undefined
  const like = `%${term}%`
  const digits = toLatinDigits(term).replace(/\D/g, '').replace(/^0/, '')
  return or(
    ilike(users.name, like),
    ilike(members.displayName, like),
    sql`${users.email}::text ilike ${like}`,
    ilike(families.name, like),
    digits.length >= 3 ? ilike(users.phone, `%${digits}%`) : undefined,
  )
}

/** Every login account on the platform, newest first, 25 per page. */
export async function searchUsers(q: string, page: number): Promise<AdminUserPage> {
  const where = searchWhere(q)
  const [rows, [total]] = await Promise.all([
    userQuery(where)
      .orderBy(desc(users.createdAt), asc(users.id))
      .limit(ADMIN_USERS_PAGE_SIZE)
      .offset(page * ADMIN_USERS_PAGE_SIZE),
    db()
      .select({ n: count() })
      .from(users)
      .leftJoin(members, eq(members.userId, users.id))
      .leftJoin(families, eq(families.id, members.familyId))
      .where(where),
  ])
  const n = total?.n ?? 0
  return {
    users: rows.map(toUserRow),
    total: n,
    page,
    pageSize: ADMIN_USERS_PAGE_SIZE,
    hasMore: (page + 1) * ADMIN_USERS_PAGE_SIZE < n,
  }
}

/** One account: facts, signed-in devices and the family it belongs to. */
export async function userDetail(id: string): Promise<AdminUserDetail> {
  const [row] = await userQuery(eq(users.id, id))
  if (!row) throw notFound()
  const now = clock.now()
  const [[acct], devices, [push], fam] = await Promise.all([
    db()
      .select({
        emailVerifiedAt: users.emailVerifiedAt,
        locale: users.locale,
        mustChangePassword: users.mustChangePassword,
      })
      .from(users)
      .where(eq(users.id, id)),
    db()
      .select({
        id: sessions.id,
        label: sessions.deviceLabel,
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.lastSeenAt,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, id), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
      .orderBy(desc(sessions.lastSeenAt))
      .limit(20),
    db().select({ n: count() }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, id)),
    row.familyId ? familyFacts(row.familyId) : Promise.resolve(null),
  ])
  return {
    ...toUserRow(row),
    emailVerified: acct?.emailVerifiedAt != null,
    locale: acct?.locale ?? 'bn',
    mustChangePassword: acct?.mustChangePassword ?? false,
    devices: devices.map((d) => ({
      id: d.id,
      label: d.label,
      createdAt: d.createdAt.toISOString(),
      lastSeenAt: d.lastSeenAt.toISOString(),
    })),
    pushDevices: push?.n ?? 0,
    family: fam,
  }
}

async function familyFacts(familyId: string): Promise<AdminUserDetail['family']> {
  const [[f], [counts]] = await Promise.all([
    db()
      .select({ f: families, ownerName: users.name })
      .from(families)
      .leftJoin(users, eq(users.id, families.ownerUserId))
      .where(eq(families.id, familyId)),
    db()
      .select({ members: count(), logins: count(members.userId) })
      .from(members)
      .where(eq(members.familyId, familyId)),
  ])
  if (!f) return null
  return {
    id: f.f.id,
    name: f.f.name,
    ownerName: f.ownerName,
    planCode: f.f.planCode,
    planExpiresAt: f.f.planExpiresAt?.toISOString() ?? null,
    members: counts?.members ?? 0,
    logins: counts?.logins ?? 0,
    storageBytes: f.f.storageBytes,
    disabled: f.f.disabledAt !== null,
    createdAt: f.f.createdAt.toISOString(),
  }
}
