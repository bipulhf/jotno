import { z } from 'zod'

/** Thumbs up or down on an assistant answer; null takes the rating back. */
export const AnswerRatingInput = z.object({ rating: z.enum(['up', 'down']).nullable() })
export type AnswerRatingInput = z.input<typeof AnswerRatingInput>
