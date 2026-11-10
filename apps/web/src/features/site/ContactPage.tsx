import { ContactInput } from '@jotno/shared/schemas/site'
import { CircleCheck, LifeBuoy, MessageSquareHeart, Siren } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { SiteShell } from '~/components/public/SiteShell'
import { Button } from '~/components/ui/Button'
import { TextArea } from '~/components/ui/TextArea'
import { TextField } from '~/components/ui/TextField'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { applyServerError, fieldError, useZodForm } from '~/lib/form'
import { Eyebrow } from './SectionHead'

const SIDE = [
  { key: 'account', icon: LifeBuoy, tone: 'bg-lilac' },
  { key: 'feedback', icon: MessageSquareHeart, tone: 'bg-sun' },
  { key: 'emergency', icon: Siren, tone: 'bg-peach' },
] as const

export function ContactPage() {
  const t = useT()
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useZodForm(ContactInput, { defaultValues: { name: '', reply: '', message: '', website: '' } })
  const { register, handleSubmit, formState, reset } = form
  const e = (n: string) => fieldError(formState.errors, n, t)
  const onSubmit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      await api.post('/site/contact', v)
      setSent(true)
      reset()
    } catch (err) {
      if (!applyServerError(form, err)) setFormError(errorMessage(err, t))
    }
  })
  return (
    <SiteShell cta={false}>
      <section className="mx-auto grid max-w-7xl gap-10 px-4 pt-12 md:px-6 md:pt-20 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div className="space-y-6">
          <div className="animate-enter">
            <Eyebrow>{t('site.nav.contact')}</Eyebrow>
          </div>
          <h1
            className="animate-enter text-[2.25rem] leading-[1.1] font-semibold tracking-tight text-heading md:text-[3.5rem]"
            style={{ '--i': 1 } as CSSProperties}
          >
            {t('site.contact.title')}
          </h1>
          <p className="animate-enter max-w-lg text-md text-ink-2 md:text-lg" style={{ '--i': 2 } as CSSProperties}>
            {t('site.contact.sub')}
          </p>
          <ul className="grid gap-3 pt-2">
            {SIDE.map(({ key, icon: Icon, tone }, i) => (
              <li
                key={key}
                className={cn('animate-enter flex gap-4 rounded-sheet p-5 text-on-accent', tone)}
                style={{ '--i': i + 3 } as CSSProperties}
              >
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface/80">
                  <Icon size={20} aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{t(`site.contact.${key}.title`)}</span>
                  <span className="block text-on-accent/80">{t(`site.contact.${key}.body`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div
          className="animate-enter rounded-panel border border-line bg-surface p-6 shadow-float md:p-10"
          style={{ '--i': 2 } as CSSProperties}
        >
          {sent ? (
            <div
              role="status"
              className="animate-pop flex min-h-[420px] flex-col items-center justify-center gap-4 text-center"
            >
              <span className="inline-flex size-16 items-center justify-center rounded-full bg-success-bg text-success-ink">
                <CircleCheck size={32} aria-hidden />
              </span>
              <h2 className="text-xl font-semibold">{t('site.contact.sentTitle')}</h2>
              <p className="max-w-sm text-ink-2">{t('site.contact.sentBody')}</p>
              <Button variant="secondary" onClick={() => setSent(false)}>
                {t('site.contact.again')}
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-5">
              <h2 className="text-xl font-semibold">{t('site.contact.formTitle')}</h2>
              <TextField label={t('site.contact.name')} autoComplete="name" error={e('name')} {...register('name')} />
              <TextField
                label={t('site.contact.reply')}
                hint={t('site.contact.replyHint')}
                autoComplete="email"
                error={e('reply')}
                {...register('reply')}
              />
              <TextArea label={t('site.contact.message')} rows={6} error={e('message')} {...register('message')} />
              {/* honeypot: hidden from people and screen readers */}
              <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
                <label>
                  {t('site.contact.honeypot')}
                  <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
                </label>
              </div>
              {formError ? (
                <p role="alert" className="font-medium text-high">
                  {formError}
                </p>
              ) : null}
              <Button type="submit" block loading={formState.isSubmitting} loadingLabel={t('site.contact.sending')}>
                {t('site.contact.send')}
              </Button>
            </form>
          )}
        </div>
      </section>
    </SiteShell>
  )
}
