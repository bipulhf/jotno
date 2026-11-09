import { securityEvents } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { type DbOrTx, db } from '../db'

type EventType = (typeof securityEvents.$inferInsert)['type']

export async function securityEvent(
  userId: string | null,
  type: EventType,
  ctx: { ip?: string; userAgent?: string } = {},
  tx: DbOrTx = db(),
): Promise<void> {
  await tx.insert(securityEvents).values({
    userId,
    type,
    ip: ctx.ip ?? '',
    userAgent: (ctx.userAgent ?? '').slice(0, 400),
    createdAt: clock.now(),
  })
}
