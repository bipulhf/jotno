import { families, members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { parseBdPhone } from '@jotno/shared/phone'
import { eq } from 'drizzle-orm'
import { hashPassword } from '../auth/password'
import { db } from '../db'

/** Create (or flag) the platform admin. New accounts must change the temporary password on first login. */
export async function ensurePlatformAdmin(
  phoneRaw: string,
  password: string,
): Promise<{ userId: string; created: boolean }> {
  const parsed = parseBdPhone(phoneRaw)
  if (!parsed.ok) throw new Error('PLATFORM_ADMIN_PHONE is not a valid Bangladeshi mobile number')
  const [existing] = await db().select({ id: users.id }).from(users).where(eq(users.phone, parsed.e164))
  if (existing) {
    await db().update(users).set({ isPlatformAdmin: true }).where(eq(users.id, existing.id))
    return { userId: existing.id, created: false }
  }
  if (password.length < 8) throw new Error('PLATFORM_ADMIN_PASSWORD must have at least 8 characters')
  const now = clock.now()
  return db().transaction(async (tx) => {
    const [u] = await tx
      .insert(users)
      .values({
        phone: parsed.e164,
        name: 'Platform admin',
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
        isPlatformAdmin: true,
        locale: 'en',
        consentTermsAt: now,
        consentAiAt: now,
      })
      .returning({ id: users.id })
    if (!u) throw new Error('admin insert failed')
    const [f] = await tx
      .insert(families)
      .values({ name: 'Jotno admin', ownerUserId: u.id })
      .returning({ id: families.id })
    await tx
      .insert(members)
      .values({ familyId: f?.id ?? '', userId: u.id, role: 'owner', displayName: 'Admin', relation: 'self' })
    return { userId: u.id, created: true }
  })
}
