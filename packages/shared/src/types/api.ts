import type { BloodGroup, Relation, Role, Sex } from '../schemas/family'

export type Allergy = {
  name: string
  drugId?: string | null
  reaction?: string | null
  severity: 'mild' | 'moderate' | 'severe'
}
export type Condition = { name: string; sinceYear?: number | null; note?: string | null }

export type MemberDto = {
  id: string
  name: string
  relation: Relation
  role: Role
  hasLogin: boolean
  /** Only visible to family admins and the member themself. */
  phone: string | null
  dob: string | null
  approxBirthYear: number | null
  sex: Sex | null
  colorIndex: number
  photoUrl: string | null
  bloodGroup: BloodGroup
  heightCm: number | null
  weightKg: number | null
  bodyUpdatedAt: string | null
  allergies: Allergy[]
  conditions: Condition[]
  epiTracking: boolean
}

export type PlanLimits = {
  members: number
  /** AI-read documents per period (a lifetime plan: documents uploaded, after which uploads stop). */
  ai_uploads_month: number
  /** AI questions per period. */
  ai_questions_month: number
  storage_mb: number
  /** How the two AI allowances are counted (plan-limits.ts); monthly when left out. */
  quota_period?: 'month' | 'lifetime' | undefined
}

export type FamilyDto = {
  id: string
  name: string
  planCode: string
  planName: { en: string; bn: string }
  planExpiresAt: string | null
  limits: PlanLimits
  reminderSlots: { morning: string; noon: string; evening: string; night: string }
  members: MemberDto[]
}

export type MeDto = {
  user: {
    id: string
    name: string
    phone: string
    email: string | null
    emailVerified: boolean
    locale: 'bn' | 'en'
    theme: 'system' | 'light' | 'dark'
    textSize: 'default' | 'large'
    mustChangePassword: boolean
    isPlatformAdmin: boolean
  }
  memberId: string
  role: Role
  family: { id: string; name: string; planCode: string }
  notice: { kind: 'moved_to_new_family' | 'removed_from_family'; at: string; familyName?: string } | null
}

export type SessionDto = {
  id: string
  deviceLabel: string
  createdAt: string
  lastSeenAt: string
  current: boolean
  appLockEnabled: boolean
}

export type InvitationDto = {
  id: string
  familyName: string
  invitedByName: string | null
  inviteeName: string
  inviteePhone: string | null
  relation: Relation
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled'
  expiresAt: string
}

export type AddMemberResult =
  | { kind: 'created'; member: MemberDto; tempPassword: string | null }
  | { kind: 'invited'; invitation: InvitationDto }
