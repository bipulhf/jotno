import type { PlanLimits } from './api'

/** A plan as shown on the public pricing page. */
export type PublicPlanDto = {
  code: string
  nameBn: string
  nameEn: string
  priceMonthBdt: number
  priceYearBdt: number
  limits: PlanLimits
}
