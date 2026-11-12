import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { plans } from './core'
import { citext } from './types'

export const localeEnum = pgEnum('locale', ['bn', 'en'])
export const themeEnum = pgEnum('theme_pref', ['system', 'light', 'dark'])
export const textSizeEnum = pgEnum('text_size', ['default', 'large'])
export const memberRole = pgEnum('member_role', ['owner', 'admin', 'member', 'profile'])
export const RELATIONS = [
  'self',
  'spouse',
  'father',
  'mother',
  'son',
  'daughter',
  'brother',
  'sister',
  'grandfather',
  'grandmother',
  'father_in_law',
  'mother_in_law',
  'other',
] as const
export const relationEnum = pgEnum('relation', RELATIONS)
export const sexEnum = pgEnum('sex', ['male', 'female', 'other'])
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const
export const bloodGroupEnum = pgEnum('blood_group', BLOOD_GROUPS)
export const invitationStatus = pgEnum('invitation_status', ['pending', 'accepted', 'declined', 'expired', 'cancelled'])
export const securityEventType = pgEnum('security_event_type', [
  'signup',
  'login_success',
  'login_failed',
  'logout',
  'password_changed',
  'password_reset_by_admin',
  'password_reset_by_email',
  'password_reset_by_sms',
  'sessions_revoked',
  'email_verified',
  'account_deleted',
  'left_family',
  'removed_from_family',
  'joined_family',
])

export type Notice = { kind: 'moved_to_new_family' | 'removed_from_family'; at: string; familyName?: string }
export type Allergy = {
  name: string
  drugId?: string | null
  reaction?: string | null
  severity: 'mild' | 'moderate' | 'severe'
}
export type Condition = { name: string; sinceYear?: number | null; note?: string | null }
export type ReminderSlots = { morning: string; noon: string; evening: string; night: string }

const ts = (name: string) => timestamp(name, { withTimezone: true })

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  phone: text('phone').notNull().unique(),
  name: text('name').notNull(),
  email: citext('email').unique(),
  emailVerifiedAt: ts('email_verified_at'),
  passwordHash: text('password_hash').notNull(),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  locale: localeEnum('locale').notNull().default('bn'),
  theme: themeEnum('theme').notNull().default('light'),
  textSize: textSizeEnum('text_size').notNull().default('default'),
  /** Push kinds the user wants (02 §6.15 notification settings); missing key = on. */
  notificationPrefs: jsonb('notification_prefs').$type<Record<string, boolean>>().notNull().default(sql`'{}'::jsonb`),
  isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
  consentTermsAt: ts('consent_terms_at').notNull(),
  consentAiAt: ts('consent_ai_at').notNull(),
  disabledAt: ts('disabled_at'),
  notice: jsonb('notice').$type<Notice | null>(),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

export const families = pgTable('families', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  planCode: text('plan_code')
    .notNull()
    .default('free')
    .references(() => plans.code),
  planExpiresAt: ts('plan_expires_at'),
  timezone: text('timezone').notNull().default('Asia/Dhaka'),
  reminderSlots: jsonb('reminder_slots')
    .$type<ReminderSlots>()
    .notNull()
    .default(sql`'{"morning":"08:00","noon":"14:00","evening":"18:00","night":"21:00"}'::jsonb`),
  storageBytes: bigint('storage_bytes', { mode: 'number' }).notNull().default(0),
  disabledAt: ts('disabled_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

export const members = pgTable(
  'members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .unique()
      .references(() => users.id, { onDelete: 'set null' }),
    role: memberRole('role').notNull(),
    displayName: text('display_name').notNull(),
    relation: relationEnum('relation').notNull().default('other'),
    dob: date('dob'),
    approxBirthYear: integer('approx_birth_year'),
    sex: sexEnum('sex'),
    photoKey: text('photo_key'),
    colorIndex: smallint('color_index').notNull().default(0),
    bloodGroup: bloodGroupEnum('blood_group').notNull().default('unknown'),
    heightCm: numeric('height_cm', { precision: 5, scale: 1 }),
    weightKg: numeric('weight_kg', { precision: 5, scale: 1 }),
    bodyUpdatedAt: date('body_updated_at'),
    allergies: jsonb('allergies').$type<Allergy[]>().notNull().default(sql`'[]'::jsonb`),
    conditions: jsonb('conditions').$type<Condition[]>().notNull().default(sql`'[]'::jsonb`),
    epiTracking: boolean('epi_tracking').notNull().default(false),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [index('members_family_idx').on(t.familyId)],
)

export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    invitedByUserId: uuid('invited_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    inviteeUserId: uuid('invitee_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    relation: relationEnum('relation').notNull().default('other'),
    status: invitationStatus('status').notNull().default('pending'),
    expiresAt: ts('expires_at').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('invitations_invitee_idx').on(t.inviteeUserId, t.status)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    deviceLabel: text('device_label').notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    ip: text('ip').notNull().default(''),
    remember: boolean('remember').notNull().default(true),
    createdAt: ts('created_at').notNull().defaultNow(),
    lastSeenAt: ts('last_seen_at').notNull().defaultNow(),
    expiresAt: ts('expires_at').notNull(),
    revokedAt: ts('revoked_at'),
    appLockEnabled: boolean('app_lock_enabled').notNull().default(false),
  },
  (t) => [uniqueIndex('sessions_token_hash_uq').on(t.tokenHash), index('sessions_user_idx').on(t.userId)],
)

const tokenTable = (name: string) =>
  pgTable(
    name,
    {
      id: uuid('id').primaryKey().defaultRandom(),
      userId: uuid('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
      tokenHash: text('token_hash').notNull(),
      email: citext('email'),
      expiresAt: ts('expires_at').notNull(),
      usedAt: ts('used_at'),
      createdAt: ts('created_at').notNull().defaultNow(),
    },
    (t) => [uniqueIndex(`${name}_token_hash_uq`).on(t.tokenHash)],
  )

export const passwordResets = tokenTable('password_resets')
export const emailVerifications = tokenTable('email_verifications')

export const phoneCodePurpose = pgEnum('phone_code_purpose', ['signup', 'reset'])

/** One-time SMS codes that prove a phone number belongs to the person (sign-up, password reset). */
export const phoneCodes = pgTable(
  'phone_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    phone: text('phone').notNull(),
    purpose: phoneCodePurpose('purpose').notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: ts('expires_at').notNull(),
    usedAt: ts('used_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('phone_codes_phone_purpose_idx').on(t.phone, t.purpose, t.createdAt)],
)

export const securityEvents = pgTable(
  'security_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    type: securityEventType('type').notNull(),
    ip: text('ip').notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('security_events_user_idx').on(t.userId, t.createdAt)],
)
