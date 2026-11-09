import { appSettings } from '@jotno/db/schema/core'
import { clock } from '@jotno/shared/clock'
import { eq } from 'drizzle-orm'
import { db } from '../db'

const KEY = '__test_clock'

/** Persist the fake clock so a separate worker process sees the same "now" (test mode only). */
export async function saveTestClock(): Promise<void> {
  const value = { frozenAt: clock.isFake() ? clock.nowMs() : null }
  await db()
    .insert(appSettings)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value } })
}

export async function loadTestClock(): Promise<void> {
  const [row] = await db().select().from(appSettings).where(eq(appSettings.key, KEY))
  const frozenAt = (row?.value as { frozenAt?: number | null } | undefined)?.frozenAt
  if (typeof frozenAt === 'number') clock.setNow(frozenAt)
  else clock.reset()
}
