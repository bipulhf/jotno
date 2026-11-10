import type { PlanLimits } from './api'
import type { UsageDto } from './records'

export type PaymentDto = {
  id: string
  planCode: string
  period: 'month' | 'year'
  amountBdt: number
  trxId: string
  senderPhone: string
  status: 'pending' | 'approved' | 'rejected'
  adminNote: string | null
  createdAt: string
  reviewedAt: string | null
  activeUntil: string | null
}

export type PlanOffer = {
  code: string
  nameEn: string
  nameBn: string
  limits: PlanLimits
  priceMonth: number
  priceYear: number
}

/** Settings → Plan (01 §12). */
export type PlanOverviewDto = {
  plan: { code: string; nameEn: string; nameBn: string; limits: PlanLimits }
  expiresAt: string | null
  /** Expired but still inside the grace days. */
  inGrace: boolean
  graceDays: number
  usage: UsageDto
  offers: PlanOffer[]
  bkashNumber: string
  pending: PaymentDto | null
  history: PaymentDto[]
  canPay: boolean
}

export type ExportDto = {
  id: string
  scope: 'self' | 'family'
  status: 'queued' | 'building' | 'ready' | 'failed' | 'expired'
  bytes: number | null
  createdAt: string
  expiresAt: string | null
  downloadUrl: string | null
}
