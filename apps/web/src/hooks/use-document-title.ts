import { useEffect } from 'react'
import { useT } from '~/i18n/context'

/** Browser tab title for screens rendered in the browser only (the app, admin): "Records | যত্ন". */
export function useDocumentTitle(title: string | null | undefined): void {
  const t = useT()
  const brand = t('app.name')
  useEffect(() => {
    if (title) document.title = title === brand ? brand : `${title} | ${brand}`
  }, [title, brand])
}
