import { members } from '@jotno/db/schema/identity'
import { emergencyCards } from '@jotno/db/schema/sharing'
import { clock } from '@jotno/shared/clock'
import { ageInYears, toLocalDate } from '@jotno/shared/dates'
import type { UpdateEmergencyInput } from '@jotno/shared/schemas/sharing'
import type { EmergencyCardDto, PublicEmergencyDto } from '@jotno/shared/types/sharing'
import { asc, eq } from 'drizzle-orm'
import { randomToken } from '../auth/tokens'
import type { Actor } from '../authz/actor'
import { canManageRecordsOf } from '../authz/records'
import { env } from '../config'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { familyMember } from './labs'
import { memberMedicines } from './medicines'
import { photoUrl } from './member-dto'

type MemberRow = typeof members.$inferSelect
type CardRow = typeof emergencyCards.$inferSelect

const NIL = '00000000-0000-0000-0000-000000000000'

/** Someone in the family who sees only what is shared with the whole family — never a private record. */
const familyViewer = (familyId: string): Actor => ({
  userId: NIL,
  familyId,
  memberId: NIL,
  role: 'member',
  isPlatformAdmin: false,
  locale: 'en',
  mustChangePassword: false,
  disabled: false,
})

const ageOf = (m: MemberRow) => {
  const today = toLocalDate(clock.now())
  if (m.dob) return ageInYears(m.dob, today)
  return m.approxBirthYear ? Number(today.slice(0, 4)) - m.approxBirthYear : null
}

async function cardRow(memberId: string): Promise<CardRow | null> {
  const [c] = await db().select().from(emergencyCards).where(eq(emergencyCards.memberId, memberId))
  return c ?? null
}

async function effectiveMedicines(viewer: Actor, m: MemberRow, c: CardRow | null): Promise<string[]> {
  if (c?.medicinesOverride) return c.medicinesOverride
  const meds = await memberMedicines(viewer, m.id)
  return [...new Set(meds.current.map((x) => [x.name, x.dosePattern].filter(Boolean).join(' · ')))]
}

async function toDto(actor: Actor, m: MemberRow, c: CardRow | null): Promise<EmergencyCardDto> {
  return {
    memberId: m.id,
    name: m.displayName,
    age: ageOf(m),
    sex: m.sex,
    bloodGroup: m.bloodGroup,
    allergies: m.allergies,
    conditions: m.conditions,
    medicines: await effectiveMedicines(actor, m, c),
    medicinesOverridden: Boolean(c?.medicinesOverride),
    contacts: c?.contacts ?? [],
    note: c?.note ?? null,
    showPhoto: c?.showPhoto ?? false,
    photoUrl: c?.showPhoto ? photoUrl(m.id, m.photoKey) : null,
    publicEnabled: Boolean(c?.publicEnabled && c.publicToken),
    publicUrl: c?.publicEnabled && c.publicToken ? `${env().APP_URL}/e/${c.publicToken}` : null,
    updatedAt: (c?.updatedAt ?? m.updatedAt).toISOString(),
    canEdit: canManageRecordsOf(actor, m),
  }
}

export async function getCard(actor: Actor, memberId: string): Promise<EmergencyCardDto> {
  const m = await familyMember(actor, memberId)
  return toDto(actor, m, await cardRow(m.id))
}

/** Every family member's card, for the offline store (01 §11). */
export async function listCards(actor: Actor): Promise<EmergencyCardDto[]> {
  const ms = await db()
    .select()
    .from(members)
    .where(eq(members.familyId, actor.familyId))
    .orderBy(asc(members.createdAt))
  return Promise.all(ms.map(async (m) => toDto(actor, m, await cardRow(m.id))))
}

async function editableMember(actor: Actor, memberId: string): Promise<MemberRow> {
  const m = await familyMember(actor, memberId)
  if (!canManageRecordsOf(actor, m)) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
  return m
}

async function upsert(memberId: string, set: Partial<typeof emergencyCards.$inferInsert>): Promise<void> {
  const values = { ...set, updatedAt: clock.now() }
  await db()
    .insert(emergencyCards)
    .values({ memberId, ...values })
    .onConflictDoUpdate({ target: emergencyCards.memberId, set: values })
}

export async function updateCard(actor: Actor, memberId: string, p: UpdateEmergencyInput): Promise<EmergencyCardDto> {
  const m = await editableMember(actor, memberId)
  const set: Partial<typeof emergencyCards.$inferInsert> = {}
  if (p.contacts !== undefined) set.contacts = p.contacts
  if (p.note !== undefined) set.note = p.note || null
  if (p.showPhoto !== undefined) set.showPhoto = p.showPhoto
  if (p.medicinesOverride !== undefined) set.medicinesOverride = p.medicinesOverride
  await upsert(m.id, set)
  return toDto(actor, m, await cardRow(m.id))
}

/** Public QR on/off. Turning it on keeps an existing token so printed cards keep working. */
export async function setPublic(actor: Actor, memberId: string, enabled: boolean): Promise<EmergencyCardDto> {
  const m = await editableMember(actor, memberId)
  const c = await cardRow(m.id)
  await upsert(m.id, { publicEnabled: enabled, publicToken: c?.publicToken ?? randomToken(16) })
  return toDto(actor, m, await cardRow(m.id))
}

/** New token: every QR printed or saved before stops working. */
export async function rotateToken(actor: Actor, memberId: string): Promise<EmergencyCardDto> {
  const m = await editableMember(actor, memberId)
  await upsert(m.id, { publicToken: randomToken(16) })
  return toDto(actor, m, await cardRow(m.id))
}

/** `/e/:token`: only the emergency fields, only while public. */
export async function publicCard(token: string): Promise<PublicEmergencyDto> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) throw notFound()
  const [row] = await db()
    .select({ c: emergencyCards, m: members })
    .from(emergencyCards)
    .innerJoin(members, eq(members.id, emergencyCards.memberId))
    .where(eq(emergencyCards.publicToken, token))
  if (!row?.c.publicEnabled) throw notFound()
  const d = await toDto(familyViewer(row.m.familyId), row.m, row.c)
  return {
    name: d.name,
    age: d.age,
    sex: d.sex,
    bloodGroup: d.bloodGroup,
    allergies: d.allergies,
    conditions: d.conditions,
    medicines: d.medicines,
    contacts: d.contacts,
    note: d.note,
    photoUrl: row.c.showPhoto && row.m.photoKey ? `/api/v1/public/emergency/${token}/photo` : null,
    updatedAt: d.updatedAt,
  }
}

/** Photo for the public card, only when the family chose to show it. */
export async function publicPhotoKey(token: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) throw notFound()
  const [row] = await db()
    .select({ c: emergencyCards, key: members.photoKey })
    .from(emergencyCards)
    .innerJoin(members, eq(members.id, emergencyCards.memberId))
    .where(eq(emergencyCards.publicToken, token))
  if (!row?.c.publicEnabled || !row.c.showPhoto || !row.key) throw notFound()
  return row.key
}
