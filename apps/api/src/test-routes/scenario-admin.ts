import { paymentRequests } from '@jotno/db/schema/billing'
import { jobs } from '@jotno/db/schema/core'
import { families, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { refreshLabNameStats } from '../jobs/reference-maintenance'
import { ensurePlatformAdmin } from '../services/platform-admin'
import { seedFamilyWithRecords } from './scenario-records'

/**
 * `admin_demo` (screens): family_with_records on Free with one approved and one pending bKash payment,
 * a failed job, unmapped lab names counted, and the platform admin account.
 */
export async function seedAdminDemo(adminPhone: string, password: string) {
  const fam = await seedFamilyWithRecords()
  await db().update(families).set({ planCode: 'free', planExpiresAt: null }).where(eq(families.id, fam.familyId))
  const now = clock.now()
  await db()
    .insert(paymentRequests)
    .values([
      {
        familyId: fam.familyId,
        submittedByUserId: fam.members.bipul.userId,
        planCode: 'plus',
        period: 'month',
        amountBdt: '149',
        trxId: 'A1B2C3D4E5',
        senderPhone: '+8801711000001',
        status: 'rejected',
        adminNote: 'TrxID পাওয়া যায়নি',
        reviewedAt: new Date(now.getTime() - 5 * 86_400_000),
        createdAt: new Date(now.getTime() - 6 * 86_400_000),
      },
      {
        familyId: fam.familyId,
        submittedByUserId: fam.members.bipul.userId,
        planCode: 'plus',
        period: 'year',
        amountBdt: '1490',
        trxId: '9F3K2L7QWE',
        senderPhone: '+8801711000001',
        createdAt: new Date(now.getTime() - 3_600_000),
      },
    ])
  await db()
    .insert(jobs)
    .values({
      type: 'build_export',
      payload: { exportId: '00000000-0000-4000-8000-000000000000' },
      status: 'failed',
      attempts: 3,
      lastError: 'storage timeout',
      runAt: now,
      finishedAt: now,
      createdAt: now,
    })
  await refreshLabNameStats()
  const admin = await ensurePlatformAdmin(adminPhone, password)
  await db().update(users).set({ mustChangePassword: false }).where(eq(users.id, admin.userId))
  return fam
}
