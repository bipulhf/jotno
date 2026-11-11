import { z } from 'zod'

/** Device and screen details sent with a bug report. Paths and sizes only, never what was on screen. */
export const BugContextInput = z.object({
  path: z.string().max(300),
  viewport: z.string().max(20),
  locale: z.enum(['bn', 'en']),
  theme: z.string().max(10),
  online: z.boolean(),
  standalone: z.boolean(),
  error: z.string().max(300).nullable(),
})

export const BugReportInput = z.object({
  message: z.string().trim().min(10, 'MESSAGE_TOO_SHORT').max(2000, 'VALIDATION_FAILED'),
  context: BugContextInput,
})
export type BugReportInput = z.input<typeof BugReportInput>

export const BugStatusInput = z.object({ status: z.enum(['open', 'fixed']) })
export const BugListQuery = z.object({ status: z.enum(['open', 'fixed', 'all']).default('open') })
