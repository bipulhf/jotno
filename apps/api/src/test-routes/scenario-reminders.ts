import { prescriptionItems } from '@jotno/db/schema/records'
import { eq } from 'drizzle-orm'
import { loadActor } from '../authz/actor'
import { db } from '../db'
import { customReminder, remindersFromRecord } from '../services/reminders'
import { seedFamilyWithRecords } from './scenario-records'

/** `with_reminders`: family_with_records + Abbu's medicine reminders and a custom one (screens). */
export async function seedWithReminders() {
  const fam = await seedFamilyWithRecords()
  const owner = await loadActor(fam.members.bipul.userId ?? '')
  if (!owner) throw new Error('owner missing')
  const recId = (fam.records as Record<string, string>).abbuRx as string
  const items = await db()
    .select({ id: prescriptionItems.id })
    .from(prescriptionItems)
    .where(eq(prescriptionItems.recordId, recId))
  await remindersFromRecord(owner, recId, {
    prescriptionItemIds: items.map((i) => i.id),
    followUp: false,
    recipientMemberIds: [fam.members.abbu.memberId, fam.members.bipul.memberId],
  })
  await customReminder(owner, {
    memberId: fam.members.ayaan.memberId,
    title: 'Vitamin D drops',
    schedule: { type: 'repeat', every: 'day', time: '20:00', start: '2026-11-09', end: null },
  })
  return fam
}
