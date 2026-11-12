import { bugReports } from '@jotno/db/schema/feedback'
import { families, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import type { BugReportInput } from '@jotno/shared/schemas/feedback'
import type { AdminBugReportDto, BugStatus } from '@jotno/shared/types/feedback'
import { desc, eq } from 'drizzle-orm'
import type { z } from 'zod'
import { LIMITS, takeToken } from '../auth/rate-limit'
import type { Actor } from '../authz/actor'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { logger } from '../logger'
import { sendMail } from './mailer'
import { contactRecipient } from './site'

type Report = z.output<typeof BugReportInput>

/** Save a bug report from a signed-in person, then tell the team by email (best effort). */
export async function submitBugReport(actor: Actor, input: Report, userAgent: string): Promise<{ id: string }> {
  const wait = await takeToken(
    `bug:user:${actor.userId}`,
    LIMITS.bugReportsPerUser.limit,
    LIMITS.bugReportsPerUser.windowMs,
  )
  if (wait) throw new AppError(429, 'RATE_LIMITED', 'Too many reports', { retryAfterSec: wait })
  const [row] = await db()
    .insert(bugReports)
    .values({
      userId: actor.userId,
      familyId: actor.familyId,
      message: input.message,
      context: { ...input.context, userAgent: userAgent.slice(0, 400) },
      createdAt: clock.now(),
    })
    .returning({ id: bugReports.id })
  if (!row) throw new Error('bug report insert failed')
  const c = input.context
  const text = [
    input.message,
    '',
    `Screen: ${c.path}`,
    `Device: ${c.viewport} · ${c.locale} · ${c.theme} · ${c.online ? 'online' : 'offline'}${c.standalone ? ' · installed' : ''}`,
    c.error ? `Error shown: ${c.error}` : null,
    `Browser: ${userAgent.slice(0, 200)}`,
    `Report: ${row.id}`,
  ]
    .filter((l) => l !== null)
    .join('\n')
  try {
    await sendMail(contactRecipient(), 'Jotno bug report', text)
  } catch {
    // the report is saved; the admin inbox still has it. Never log what the person wrote.
    logger().warn('bug report email not sent')
  }
  return { id: row.id }
}

/** Reports for the admin inbox, newest first. */
export async function listBugReports(status: BugStatus | 'all'): Promise<AdminBugReportDto[]> {
  const rows = await db()
    .select({ r: bugReports, userName: users.name, familyName: families.name })
    .from(bugReports)
    .leftJoin(users, eq(users.id, bugReports.userId))
    .leftJoin(families, eq(families.id, bugReports.familyId))
    .where(status === 'all' ? undefined : eq(bugReports.status, status))
    .orderBy(desc(bugReports.createdAt))
    .limit(200)
  return rows.map(({ r, userName, familyName }) => ({
    id: r.id,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    fixedAt: r.fixedAt?.toISOString() ?? null,
    user: r.userId && userName ? { id: r.userId, name: userName } : null,
    family: r.familyId && familyName ? { id: r.familyId, name: familyName } : null,
    context: r.context,
  }))
}

export async function setBugStatus(id: string, status: BugStatus): Promise<void> {
  const done = await db()
    .update(bugReports)
    .set({ status, fixedAt: status === 'fixed' ? clock.now() : null })
    .where(eq(bugReports.id, id))
    .returning({ id: bugReports.id })
  if (!done.length) throw notFound()
}
