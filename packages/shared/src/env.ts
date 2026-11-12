import { z } from 'zod'

const bool01 = z
  .enum(['0', '1', 'true', 'false', ''])
  .default('0')
  .transform((v) => v === '1' || v === 'true')

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  API_PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1).default('postgres://jotno:jotno@localhost:55432/jotno'),
  S3_ENDPOINT: z.string().url().default('http://localhost:59000'),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().min(1).default('jotno'),
  S3_ACCESS_KEY_ID: z.string().default('jotno'),
  S3_SECRET_ACCESS_KEY: z.string().default('jotno-secret'),
  S3_PUBLIC_ENDPOINT: z.string().default(''),
  S3_FORCE_PATH_STYLE: bool01,
  SMTP_URL: z.string().default('smtp://localhost:51025'),
  MAIL_FROM: z.string().default('Jotno <no-reply@jotno.example>'),
  MAILPIT_API_URL: z.string().default(''),
  /** Where contact-form messages go; empty = the address in MAIL_FROM. */
  CONTACT_TO: z.string().default(''),
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z.string().default('mailto:admin@jotno.example'),
  AI_PROVIDER: z.enum(['fake', 'live']).default('fake'),
  OPENAI_API_KEY: z.string().default(''),
  OPENAI_EXTRACTION_MODEL: z.string().default(''),
  OPENAI_SMALL_MODEL: z.string().default(''),
  /** Reasoning effort when reading documents; `none` for a model without reasoning. */
  OPENAI_EXTRACTION_EFFORT: z.enum(['none', 'low', 'medium', 'high']).default('medium'),
  /** Chat model until the platform admin picks one (admin → AI usage); empty = OPENAI_EXTRACTION_MODEL. */
  OPENAI_CHAT_MODEL: z.string().default(''),
  OPENAI_EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().default(1536),
  PUSH_MODE: z.enum(['webpush', 'sink']).default('sink'),
  /**
   * Phone verification by SMS (sign-up and forgotten password): off = no codes asked; sink = codes kept in
   * memory (tests); live = OneCodeSoft. `live` without SMS_API_URL and SMS_API_KEY behaves as off.
   */
  SMS_MODE: z.enum(['off', 'sink', 'live']).default('off'),
  /** Base address from the OneCodeSoft dashboard (API section), without the /v3/... path. */
  SMS_API_URL: z.string().default(''),
  SMS_API_KEY: z.string().default(''),
  SMS_SENDER_ID: z.string().default(''),
  /** Look up medicines missing from the database on medex.com.bd (only the medicine name is sent). */
  MEDEX_LOOKUP: z.enum(['on', 'off']).default('off'),
  TEST_ROUTES: bool01,
  PLATFORM_ADMIN_PHONE: z.string().default(''),
  PLATFORM_ADMIN_PASSWORD: z.string().default(''),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  FIXTURES_DIR: z.string().default(''),
})

export type Env = z.infer<typeof EnvSchema>

export class EnvError extends Error {}

/** Validate env at startup; throws a readable message listing every bad variable. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const cleaned: Record<string, string> = {}
  for (const [k, v] of Object.entries(source)) if (v !== undefined && v !== '') cleaned[k] = v
  const parsed = EnvSchema.safeParse(cleaned)
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    throw new EnvError(`Invalid environment configuration:\n${lines.join('\n')}`)
  }
  const env = parsed.data
  if (env.NODE_ENV === 'production' && env.TEST_ROUTES) {
    throw new EnvError('TEST_ROUTES must be 0 in production')
  }
  return env
}

/** Test routes are mounted only when both NODE_ENV=test and TEST_ROUTES=1. */
export function testRoutesEnabled(env: Pick<Env, 'NODE_ENV' | 'TEST_ROUTES'>): boolean {
  return env.NODE_ENV === 'test' && env.TEST_ROUTES === true
}

/** SMS codes are asked for only when a sender is really available. */
export function smsEnabled(env: Pick<Env, 'SMS_MODE' | 'SMS_API_URL' | 'SMS_API_KEY'>): boolean {
  if (env.SMS_MODE === 'sink') return true
  return env.SMS_MODE === 'live' && env.SMS_API_URL !== '' && env.SMS_API_KEY !== ''
}

/**
 * Live AI is usable when the provider is live, the OpenAI key exists and an extraction model is set.
 * Reading, chat and doctor summaries all run on OpenAI.
 */
export function aiConfigured(
  env: Pick<Env, 'AI_PROVIDER' | 'OPENAI_API_KEY'> & Partial<Pick<Env, 'OPENAI_EXTRACTION_MODEL'>>,
): boolean {
  if (env.AI_PROVIDER === 'fake') return true
  return env.OPENAI_API_KEY !== '' && (env.OPENAI_EXTRACTION_MODEL ?? 'set') !== ''
}
