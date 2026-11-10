/** Plan display name for a plan code in the admin lists ("free" → "ফ্রি", "plus" → "প্লাস"). */
export const planLabel = (code: string, t: (k: string) => string) =>
  code === 'free' ? t('admin.planFree') : code === 'plus' ? t('admin.planPlus') : code
