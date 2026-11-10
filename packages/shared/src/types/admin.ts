import type { PlanLimits } from './api'
import type { PaymentDto } from './billing'

export type AdminDashboardDto = {
  families: number
  users: number
  active7d: number
  active30d: number
  uploadsThisMonth: number
  questionsThisMonth: number
  aiCostThisMonth: { provider: string; model: string; costUsd: number; calls: number }[]
  storageBytes: number
  jobs: { queued: number; failed: number }
  pendingPayments: number
}

export type AdminFamilyRow = {
  id: string
  name: string
  ownerName: string | null
  ownerPhone: string | null
  planCode: string
  planExpiresAt: string | null
  members: number
  storageBytes: number
  createdAt: string
  disabled: boolean
}

export type AdminFamilyDetail = AdminFamilyRow & {
  usage: { period: string; aiUploads: number; aiQuestions: number }
  memberList: { id: string; name: string; role: string; userId: string | null; phone: string | null }[]
  payments: PaymentDto[]
}

export type AdminPaymentRow = PaymentDto & { familyId: string; familyName: string }

export type AdminPlan = {
  code: string
  nameEn: string
  nameBn: string
  limits: PlanLimits
  priceMonth: number
  priceYear: number
  active: boolean
}

export type AdminSettings = { bkashNumber: string; graceDays: number; supportContact: string }

export type AdminDrug = {
  id: string
  brandName: string
  genericName: string
  strength: string | null
  form: string | null
  manufacturer: string | null
  aliases: string[]
  verified: boolean
  source: string
}

export type DrugImportPreview = {
  valid: number
  issues: { line: number; message: string }[]
  sample: { brandName: string; genericName: string; strength: string | null }[]
}

export type AdminLabTest = {
  id: string
  code: string
  nameEn: string
  nameBn: string
  category: string
  aliases: string[]
  canonicalUnit: string
}

export type AdminVaccineItem = {
  id: string
  vaccineCode: string
  doseNumber: number
  labelEn: string
  labelBn: string
  dueAgeDays: number
  notes: string | null
}

export type AdminAiUsageRow = {
  familyId: string
  familyName: string
  aiUploads: number
  aiQuestions: number
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export type AdminModelPrice = { model: string; inputPerMtokUsd: number; outputPerMtokUsd: number }

export type AdminJob = {
  id: string
  type: string
  attempts: number
  lastError: string | null
  createdAt: string
  finishedAt: string | null
}
