import { useI18n } from '~/i18n/context'
import type { Locale } from '~/i18n/runtime'
import { SegmentedControl } from './SegmentedControl'

export function LanguageToggle({
  className,
  onChanged,
}: {
  className?: string | undefined
  onChanged?: (l: Locale) => void
}) {
  const { locale, setLocale, t } = useI18n()
  return (
    <SegmentedControl<Locale>
      className={className}
      size="sm"
      label={t('language.label')}
      value={locale}
      onChange={async (l) => {
        await setLocale(l)
        onChanged?.(l)
      }}
      segments={[
        { value: 'bn', label: 'বাংলা', lang: 'bn' },
        { value: 'en', label: 'English', lang: 'en' },
      ]}
    />
  )
}
