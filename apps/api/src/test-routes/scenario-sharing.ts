import { members } from '@jotno/db/schema/identity'
import { emergencyCards, shares } from '@jotno/db/schema/sharing'
import { clock } from '@jotno/shared/clock'
import { eq } from 'drizzle-orm'
import { sha256 } from '../auth/tokens'
import { db } from '../db'
import { runShareSummary } from '../services/shares'
import { seedFamilyWithRecords } from './scenario-records'

/** Fixed tokens so screenshots can open the public pages. Test routes only. */
export const DEMO_SHARE_TOKEN = 'demoShareToken0000000A'
export const DEMO_EMERGENCY_TOKEN = 'demoEmergencyToken000A'

/**
 * `with_sharing`: family_with_records + Abbu's allergies, emergency card (public) and a 24-hour share of
 * three records with a ready summary (screens).
 */
export async function seedWithSharing() {
  const fam = await seedFamilyWithRecords()
  const abbu = fam.members.abbu
  const recs = fam.records as Record<string, string>
  await db()
    .update(members)
    .set({
      allergies: [{ name: 'Penicillin', severity: 'severe', reaction: 'Rash, breathing trouble' }],
      conditions: [{ name: 'Hypertension', sinceYear: 2015 }],
      bloodGroup: 'B+',
    })
    .where(eq(members.id, abbu.memberId))
  await db()
    .insert(emergencyCards)
    .values({
      memberId: abbu.memberId,
      publicEnabled: true,
      publicToken: DEMO_EMERGENCY_TOKEN,
      contacts: [
        { name: 'Bipul', relation: 'ছেলে', phone: '01711000001' },
        { name: 'Nusrat', relation: 'বৌমা', phone: '01711000002' },
      ],
      note: 'পেসমেকার আছে · Has a pacemaker',
    })
  const now = clock.now()
  const [s] = await db()
    .insert(shares)
    .values({
      familyId: fam.familyId,
      memberId: abbu.memberId,
      createdByUserId: fam.members.bipul.userId,
      tokenHash: sha256(DEMO_SHARE_TOKEN),
      recordIds: [recs.abbuRx, recs.abbuEcg, recs.abbuLipid].filter(Boolean) as string[],
      includeSummary: true,
      summaryStatus: 'pending',
      expiresAt: new Date(now.getTime() + 86_400_000),
      createdAt: now,
    })
    .returning()
  if (s) await runShareSummary(s.id)
  // older links, so the list shows every status
  const old = (hours: number, revoked: boolean) => ({
    familyId: fam.familyId,
    memberId: abbu.memberId,
    createdByUserId: fam.members.nusrat.userId,
    tokenHash: sha256(`old-${hours}-${revoked}`),
    recordIds: [recs.abbuRx as string],
    expiresAt: new Date(now.getTime() - hours * 3_600_000 + (revoked ? 7 * 86_400_000 : 3_600_000)),
    revokedAt: revoked ? new Date(now.getTime() - hours * 3_600_000 + 1_800_000) : null,
    viewCount: revoked ? 0 : 2,
    lastViewedAt: revoked ? null : new Date(now.getTime() - hours * 3_600_000 + 600_000),
    createdAt: new Date(now.getTime() - hours * 3_600_000),
  })
  await db()
    .insert(shares)
    .values([old(72, false), old(240, true)])
  return { ...fam, shareToken: DEMO_SHARE_TOKEN, emergencyToken: DEMO_EMERGENCY_TOKEN }
}
