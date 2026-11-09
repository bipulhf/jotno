import type { ReminderDto } from '@jotno/shared/types/reminders'
import { useQuery } from '@tanstack/react-query'
import { api } from '~/lib/api'

export const remindersKey = ['reminders'] as const

export function useReminders() {
  return useQuery({
    queryKey: remindersKey,
    queryFn: () => api.get<{ reminders: ReminderDto[]; today: string }>('/reminders'),
  })
}

/** Calendar day (Asia/Dhaka) of an instant. */
export const dhakaDay = (iso: string) => new Date(new Date(iso).getTime() + 6 * 3_600_000).toISOString().slice(0, 10)
