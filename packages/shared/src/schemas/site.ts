import { z } from 'zod'

/** Contact form on the public site. `website` is a honeypot: people never see or fill it. */
export const ContactInput = z.object({
  name: z.string().trim().min(1, 'NAME_REQUIRED').max(80, 'VALIDATION_FAILED'),
  reply: z.string().trim().min(5, 'VALIDATION_FAILED').max(120, 'VALIDATION_FAILED'),
  message: z.string().trim().min(10, 'MESSAGE_TOO_SHORT').max(2000, 'VALIDATION_FAILED'),
  website: z.string().max(200).optional(),
})
export type ContactInput = z.input<typeof ContactInput>
