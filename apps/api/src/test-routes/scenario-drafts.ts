import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { recordFiles, records } from '@jotno/db/schema/records'
import { clock } from '@jotno/shared/clock'
import { env } from '../config'
import { db } from '../db'
import { processUpload } from '../jobs/process-upload'
import { fileKey } from '../storage/keys'
import { putObject } from '../storage/s3'
import { seedFamilyBasic } from './scenarios'

/** `review_drafts`: family_basic + uploads read by the fake extractor (ready to check, one unreadable). */
export async function seedReviewDrafts() {
  const fam = await seedFamilyBasic()
  const m = fam.members
  const uploads = [
    ['rx-handwritten-bn-01.jpg', m.bipul.memberId, 'rx'],
    ['lab-diabetes-01.jpg', m.ammu.memberId, 'lab'],
    ['rx-penicillin-01.jpg', m.ammu.memberId, 'allergy'],
    ['rx-name-mismatch-01.jpg', m.bipul.memberId, 'mismatch'],
    ['fail-blurry-01.jpg', m.bipul.memberId, 'failed'],
  ] as const
  const drafts: Record<string, string> = {}
  for (const [name, memberId, key] of uploads) {
    const now = clock.now()
    const [rec] = await db()
      .insert(records)
      .values({
        familyId: fam.familyId,
        memberId,
        type: 'other',
        status: 'processing',
        source: 'upload',
        extractionMeta: { enhanced: true },
        createdByUserId: m.bipul.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: records.id })
    if (!rec) throw new Error('record insert failed')
    const bytes = new Uint8Array(await readFile(join(env().FIXTURES_DIR, 'docs', name)))
    const fileId = crypto.randomUUID()
    const objectKey = fileKey(fam.familyId, rec.id, fileId, 'original', 'jpg')
    await putObject(objectKey, bytes, 'image/jpeg')
    await db().insert(recordFiles).values({
      id: fileId,
      recordId: rec.id,
      pageIndex: 0,
      originalName: name,
      mime: 'image/jpeg',
      originalKey: objectKey,
      bytesTotal: bytes.length,
    })
    await processUpload({ recordId: rec.id })
    drafts[key] = rec.id
  }
  return { ...fam, drafts }
}
