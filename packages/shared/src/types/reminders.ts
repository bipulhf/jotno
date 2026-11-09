import type { ReminderSchedule } from '../reminders/schedule'

export type ReminderKind = 'medicine' | 'follow_up' | 'vaccine' | 'custom'

export type ReminderDto = {
  id: string
  kind: ReminderKind
  memberId: string
  title: string
  body: string | null
  schedule: ReminderSchedule
  active: boolean
  pausedUntil: string | null
  /** Next delivery (ISO), null when finished or paused without end. */
  next: string | null
  recipients: { userId: string; memberId: string | null; name: string }[]
  recordId: string | null
  canEdit: boolean
}

export type NotificationPrefs = Record<
  'medicine' | 'follow_up' | 'vaccine' | 'custom' | 'ready_to_check' | 'plan',
  boolean
>
