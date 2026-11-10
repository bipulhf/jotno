import type { Allergy, Condition } from './api'

export type EmergencyContact = { name: string; relation: string; phone: string }

export type ShareExpiry = '1h' | '24h' | '7d'
export type SummaryStatus = 'pending' | 'ready' | 'failed' | 'none'

/** A share as the family sees it (member page → Shares). */
export type ShareDto = {
  id: string
  memberId: string
  recordCount: number
  includeSummary: boolean
  summaryStatus: SummaryStatus
  createdAt: string
  expiresAt: string
  revokedAt: string | null
  viewCount: number
  lastViewedAt: string | null
  status: 'active' | 'expired' | 'revoked'
  createdByName: string | null
  canRevoke: boolean
}

/** Returned once, on create: the token is never readable again. */
export type CreatedShareDto = { share: ShareDto; url: string; token: string }

export type PublicShareRecord = {
  id: string
  type: string
  title: string
  recordDate: string
  facility: string | null
  doctor: string | null
  /** Short structured lines (medicines, lab results, diagnosis) — no AI text. */
  lines: string[]
  files: { id: string; mime: string; width: number | null; height: number | null }[]
}

export type PublicShareDto =
  | { status: 'expired' }
  | {
      status: 'active'
      memberName: string
      sharedBy: string | null
      expiresAt: string
      summaryStatus: SummaryStatus
      summaryMd: string | null
      records: PublicShareRecord[]
    }

/** Emergency card as edited in the app. `medicines` is the effective list (override or current medicines). */
export type EmergencyCardDto = {
  memberId: string
  name: string
  age: number | null
  sex: 'male' | 'female' | 'other' | null
  bloodGroup: string
  allergies: Allergy[]
  conditions: Condition[]
  medicines: string[]
  medicinesOverridden: boolean
  contacts: EmergencyContact[]
  note: string | null
  showPhoto: boolean
  photoUrl: string | null
  publicEnabled: boolean
  publicUrl: string | null
  updatedAt: string
  canEdit: boolean
}

export type PublicEmergencyDto = Omit<
  EmergencyCardDto,
  'memberId' | 'medicinesOverridden' | 'showPhoto' | 'publicEnabled' | 'publicUrl' | 'canEdit'
>
