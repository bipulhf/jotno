import type { members, users } from '@jotno/db/schema/identity'
import type { MemberDto } from '@jotno/shared/types/api'
import { sha256 } from '../auth/tokens'

type MemberRow = typeof members.$inferSelect
type UserRow = Pick<typeof users.$inferSelect, 'phone'> | null

export function photoUrl(memberId: string, photoKey: string | null): string | null {
  return photoKey ? `/api/v1/members/${memberId}/photo?v=${sha256(photoKey).slice(0, 10)}` : null
}

export function toMemberDto(m: MemberRow, user: UserRow, opts: { revealPhone: boolean }): MemberDto {
  return {
    id: m.id,
    name: m.displayName,
    relation: m.relation,
    role: m.role,
    hasLogin: m.userId !== null,
    phone: opts.revealPhone && user ? user.phone : null,
    dob: m.dob,
    approxBirthYear: m.approxBirthYear,
    sex: m.sex,
    colorIndex: m.colorIndex,
    photoUrl: photoUrl(m.id, m.photoKey),
    bloodGroup: m.bloodGroup,
    heightCm: m.heightCm === null ? null : Number(m.heightCm),
    weightKg: m.weightKg === null ? null : Number(m.weightKg),
    bodyUpdatedAt: m.bodyUpdatedAt,
    allergies: m.allergies,
    conditions: m.conditions,
    epiTracking: m.epiTracking,
  }
}
