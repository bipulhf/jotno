import { z } from 'zod'

/** Platform admin inputs. Query strings arrive as text, so numbers are coerced. */

export const ADMIN_USERS_PAGE_SIZE = 25

export const adminUserListQuerySchema = z.object({
  /** Name, phone (any format), email or family name. */
  q: z.string().trim().max(80).default(''),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
})
export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>

export const adminAnalyticsQuerySchema = z.object({
  /** Daily charts look back this many Asia/Dhaka calendar days, today included. */
  days: z.coerce.number().int().min(7).max(365).default(90),
  /** Monthly charts cover this many calendar months, this month included. */
  months: z.coerce.number().int().min(3).max(24).default(12),
})
export type AdminAnalyticsQuery = z.infer<typeof adminAnalyticsQuerySchema>

/** Change a family's plan by hand; `expiresAt` null = no end date (always null for Free). */
export const adminFamilyPlanSchema = z.object({
  planCode: z.string().min(1).max(20),
  expiresAt: z.string().datetime({ offset: true }).nullable(),
})
export type AdminFamilyPlanInput = z.infer<typeof adminFamilyPlanSchema>
