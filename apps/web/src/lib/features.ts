/**
 * Build-time feature switches for steps whose backing feature ships in a later phase.
 * `reminderSuggestions`: the post-confirm "Set reminders?" step (07 §Phase 3). The API already
 * returns `suggestedReminders`; the step turns on with reminders in phase 6.
 */
export const FEATURES = {
  reminderSuggestions: false,
} as const
