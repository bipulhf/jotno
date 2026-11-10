import { usageCounters } from '@jotno/db/schema/ai'
import { families, invitations, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { addDays, monthPeriod, toLocalDate } from '@jotno/shared/dates'
import { eq } from 'drizzle-orm'
import { hashPassword } from '../auth/password'
import { db } from '../db'
import { ensurePlatformAdmin } from '../services/platform-admin'
import { SEED_PASSWORD, seedMember, seedUserWithFamily } from './seed-builders'

export const SCENARIOS = [
  'empty',
  'solo_user',
  'family_basic',
  'second_family',
  'platform_admin',
  'platform_admin_first_login',
  'must_change',
  'invite_pending',
  'quota_storage_full',
  'family_with_records',
  'quota_almost_full',
  'review_drafts',
  'chat_history',
  'with_reminders',
  'with_sharing',
  'admin_demo',
] as const
export type Scenario = (typeof SCENARIOS)[number]

export const PHONES = {
  bipul: '01711000001',
  nusrat: '01711000002',
  abbu: '01711000003',
  sumi: '01911000001',
  karim: '01811000001',
  admin: '01999000000',
} as const

export async function seedFamilyBasic() {
  const today = toLocalDate(clock.now())
  const bipul = await seedUserWithFamily({
    name: 'Bipul Hasan',
    displayName: 'Bipul',
    phone: PHONES.bipul,
    familyName: 'Hasan family',
    sex: 'male',
    dob: '1992-03-15',
    email: 'bipul@example.com',
  })
  const nusrat = await seedMember(bipul.familyId, {
    displayName: 'Nusrat',
    relation: 'spouse',
    colorIndex: 1,
    sex: 'female',
    dob: '1995-06-20',
    login: { name: 'Nusrat Jahan', phone: PHONES.nusrat, role: 'admin' },
  })
  const abbu = await seedMember(bipul.familyId, {
    displayName: 'Abbu',
    relation: 'father',
    colorIndex: 2,
    sex: 'male',
    dob: '1960-01-10',
    bloodGroup: 'B+',
    conditions: [{ name: 'Hypertension', sinceYear: 2015, note: null }],
    login: { name: 'Abdul Karim', phone: PHONES.abbu, role: 'member' },
  })
  const ammu = await seedMember(bipul.familyId, {
    displayName: 'Ammu',
    relation: 'mother',
    colorIndex: 3,
    sex: 'female',
    approxBirthYear: 1962,
    bloodGroup: 'O+',
    allergies: [{ name: 'Penicillin', severity: 'severe', reaction: 'Rash, breathing trouble', drugId: null }],
    conditions: [{ name: 'Diabetes', sinceYear: 2018, note: null }],
  })
  const ayaan = await seedMember(bipul.familyId, {
    displayName: 'Ayaan',
    relation: 'son',
    colorIndex: 4,
    sex: 'male',
    dob: addDays(today, -122),
  })
  // Plus plan so admin flows can add members (Free allows 4; this family already has 5).
  await db()
    .update(families)
    .set({ planCode: 'plus', planExpiresAt: new Date(clock.nowMs() + 365 * 86_400_000) })
    .where(eq(families.id, bipul.familyId))
  return { familyId: bipul.familyId, password: SEED_PASSWORD, members: { bipul, nusrat, abbu, ammu, ayaan } }
}

export async function seedSecondFamily() {
  const karim = await seedUserWithFamily({
    name: 'Karim Uddin',
    phone: PHONES.karim,
    familyName: 'Uddin family',
    sex: 'male',
  })
  const mitu = await seedMember(karim.familyId, {
    displayName: 'Mitu',
    relation: 'daughter',
    colorIndex: 1,
    sex: 'female',
    dob: '2015-02-02',
  })
  return { familyId: karim.familyId, password: SEED_PASSWORD, members: { karim, mitu } }
}

/** Scenario seeds for tests (06 §3). Grows phase by phase. */
export async function runScenario(scenario: Scenario): Promise<Record<string, unknown>> {
  switch (scenario) {
    case 'empty':
      return {}
    case 'solo_user': {
      const sumi = await seedUserWithFamily({
        name: 'Sumi Akter',
        displayName: 'Sumi',
        phone: PHONES.sumi,
        familyName: 'Sumi-এর পরিবার',
        sex: 'female',
      })
      return { familyId: sumi.familyId, password: SEED_PASSWORD, members: { sumi } }
    }
    case 'family_basic':
      return seedFamilyBasic()
    case 'second_family':
      return seedSecondFamily()
    case 'must_change': {
      const fam = await seedFamilyBasic()
      const rafi = await seedMember(fam.familyId, {
        displayName: 'Rafi',
        relation: 'brother',
        colorIndex: 5,
        login: { name: 'Rafi Hasan', phone: '01711000004', role: 'member', mustChangePassword: true },
      })
      await db()
        .update(users)
        .set({ passwordHash: await hashPassword('01711000004') })
        .where(eq(users.id, rafi.userId ?? ''))
      return { ...fam, rafi }
    }
    case 'invite_pending': {
      const fam = await seedFamilyBasic()
      const sumi = await seedUserWithFamily({
        name: 'Sumi Akter',
        displayName: 'Sumi',
        phone: PHONES.sumi,
        familyName: 'Sumi-এর পরিবার',
        sex: 'female',
      })
      await db()
        .insert(invitations)
        .values({
          familyId: fam.familyId,
          invitedByUserId: fam.members.bipul.userId,
          inviteeUserId: sumi.userId ?? '',
          relation: 'sister',
          expiresAt: new Date(clock.nowMs() + 7 * 86_400_000),
        })
      return { ...fam, sumi }
    }
    case 'family_with_records':
      return (await import('./scenario-records')).seedFamilyWithRecords()
    case 'admin_demo':
      return (await import('./scenario-admin')).seedAdminDemo(PHONES.admin, SEED_PASSWORD)
    case 'with_sharing':
      return (await import('./scenario-sharing')).seedWithSharing()
    case 'with_reminders':
      return (await import('./scenario-reminders')).seedWithReminders()
    case 'chat_history':
      return (await import('./scenario-chat')).seedChatHistory()
    case 'review_drafts':
      return (await import('./scenario-drafts')).seedReviewDrafts()
    case 'quota_almost_full': {
      // First family (family_basic) on Free with 19/20 AI reads and 29/30 questions this month (06 §3).
      const [fam] = await db().select({ id: families.id }).from(families).limit(1)
      if (!fam) return {}
      await db().update(families).set({ planCode: 'free', planExpiresAt: null }).where(eq(families.id, fam.id))
      await db()
        .insert(usageCounters)
        .values({ familyId: fam.id, period: monthPeriod(clock.now()), aiUploads: 19, aiQuestions: 29 })
        .onConflictDoUpdate({
          target: [usageCounters.familyId, usageCounters.period],
          set: { aiUploads: 19, aiQuestions: 29 },
        })
      return { familyId: fam.id }
    }
    case 'quota_storage_full': {
      // nearly full Free storage for the first family (used with family_basic)
      const [fam] = await db().select({ id: families.id }).from(families).limit(1)
      if (fam)
        await db()
          .update(families)
          .set({ planCode: 'free', storageBytes: 499 * 1024 * 1024 })
          .where(eq(families.id, fam.id))
      return { familyId: fam?.id ?? null }
    }
    case 'platform_admin_first_login': {
      // as `bun run admin:ensure` leaves it: a temporary password that is not the mobile number
      const r = await ensurePlatformAdmin(PHONES.admin, SEED_PASSWORD)
      return { userId: r.userId, phone: PHONES.admin, password: SEED_PASSWORD }
    }
    case 'platform_admin': {
      const r = await ensurePlatformAdmin(PHONES.admin, SEED_PASSWORD)
      await db().update(users).set({ mustChangePassword: false }).where(eq(users.id, r.userId))
      return { userId: r.userId, phone: PHONES.admin, password: SEED_PASSWORD }
    }
  }
}
