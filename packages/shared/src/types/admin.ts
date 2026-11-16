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
  trends: AdminDashboardTrends
}

/** Dashboard trend lines (oldest first): signups per day, AI questions and revenue per month. */
export type AdminDashboardTrends = {
  signupsDaily: number[]
  questionsMonthly: number[]
  revenueMonthly: number[]
  payingFamilies: number
}

export type AdminMemberRole = 'owner' | 'admin' | 'member' | 'profile'

/** One login account (admin users list). Account facts only — never health data. */
export type AdminUserRow = {
  id: string
  name: string
  phone: string
  email: string | null
  isPlatformAdmin: boolean
  /** The account or its family is disabled. */
  disabled: boolean
  createdAt: string
  lastSeenAt: string | null
  familyId: string | null
  familyName: string | null
  role: AdminMemberRole | null
  planCode: string | null
  planExpiresAt: string | null
}

export type AdminUserPage = { users: AdminUserRow[]; total: number; page: number; pageSize: number; hasMore: boolean }

export type AdminUserDetail = AdminUserRow & {
  emailVerified: boolean
  locale: 'bn' | 'en'
  mustChangePassword: boolean
  /** Signed-in devices (not revoked, not expired), most recent first. */
  devices: { id: string; label: string; createdAt: string; lastSeenAt: string }[]
  pushDevices: number
  family: {
    id: string
    name: string
    ownerName: string | null
    planCode: string
    planExpiresAt: string | null
    members: number
    logins: number
    storageBytes: number
    disabled: boolean
    createdAt: string
  } | null
}

export type AdminRecencyBucket = 'today' | 'week' | 'month' | 'quarter' | 'older' | 'never'

/**
 * Platform analytics (admin panel). Built only from accounts, families, member counts, sessions, plans,
 * payments, usage counters, the AI cost log, push subscriptions and jobs — never record content.
 */
export type AdminAnalyticsDto = {
  generatedAt: string
  range: { days: number; months: number }
  totals: {
    users: number
    families: number
    members: number
    profileOnly: number
    platformAdmins: number
    emailVerified: number
  }
  signups: {
    daily: { date: string; users: number; families: number }[]
    monthly: { month: string; users: number; families: number }[]
  }
  active: {
    dau: number
    wau: number
    mau: number
    /** Users by when they were last seen: today, 2–7 days, 8–30, 31–90, older, never. */
    recency: { bucket: AdminRecencyBucket; users: number }[]
  }
  plans: {
    byPlan: { planCode: string; nameEn: string; nameBn: string; families: number }[]
    /** Families on a paid plan whose end date has not passed. */
    paying: number
    /** Paid plans ending in the next 30 days, soonest first. */
    expiring: { familyId: string; name: string; planCode: string; expiresAt: string }[]
  }
  revenue: {
    /** Approved bKash payments, by the month they were approved. */
    monthly: { month: string; amountBdt: number; payments: number; families: number }[]
    pending: { count: number; amountBdt: number }
  }
  ai: {
    monthly: { month: string; uploads: number; questions: number; costUsd: number; calls: number }[]
    /** Last 30 days. */
    byPurpose: { purpose: string; calls: number; costUsd: number }[]
  }
  storage: {
    totalBytes: number
    top: { familyId: string; name: string; planCode: string; storageBytes: number }[]
  }
  push: { users: number; devices: number; failing: number }
  jobs: {
    queued: number
    running: number
    failed: number
    done24h: number
    failed24h: number
    oldestQueuedAt: string | null
    /** Jobs created in the last 7 days, by type and status. */
    byType: { type: string; queued: number; running: number; failed: number; done: number }[]
  }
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

/** How often people corrected the AI's reading, for one model and prompt version (counts only). */
export type AdminReadingQuality = {
  model: string
  promptVersion: string | null
  documents: number
  lastAt: string
  /** Per part of the reading (CORRECTION_FIELDS): things the AI gave and how many were changed. */
  fields: Record<string, { total: number; changed: number }>
}

/** Thumbs up and down on chat answers, for one model and prompt version. */
export type AdminAnswerQuality = {
  model: string | null
  promptVersion: string | null
  up: number
  down: number
  lastAt: string
}

export type AdminAiQualityDto = {
  days: number
  reading: AdminReadingQuality[]
  answers: AdminAnswerQuality[]
  /** Tools used by answers rated not helpful, most often first. */
  downTools: { tool: string; count: number }[]
}

export type AdminModelPrice = {
  model: string
  inputPerMtokUsd: number
  outputPerMtokUsd: number
  /** Price of input read from the provider's prompt cache; null = same as the input price. */
  cachedInputPerMtokUsd: number | null
}

export type AdminJob = {
  id: string
  type: string
  attempts: number
  lastError: string | null
  createdAt: string
  finishedAt: string | null
}
