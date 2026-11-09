import { Link } from '@tanstack/react-router'
import { useT } from '~/i18n/context'

export function NotFoundPage() {
  const t = useT()
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <img src="/icons/logo-96.webp" alt="" width={80} height={96} />
      <h1 className="text-xl font-semibold">{t('state.notFoundTitle')}</h1>
      <p className="text-ink-2">{t('state.notFoundBody')}</p>
      <Link
        to="/"
        className="press inline-flex min-h-12 items-center rounded-input bg-primary px-5 font-semibold text-on-primary"
      >
        {t('state.goHome')}
      </Link>
    </main>
  )
}
