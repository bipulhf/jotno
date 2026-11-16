import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { CreditCard, Download, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Spinner } from '~/components/ui/Spinner'
import { useI18n } from '~/i18n/context'
import type { ImageLabels } from '~/lib/emergency-images'

type Kind = 'wall' | 'wallet'
type Made = { key: string; blob: Blob; url: string }

const make = async (kind: Kind, card: EmergencyCardDto, url: string, labels: ImageLabels) => {
  const img = await import('~/lib/emergency-images')
  return kind === 'wall' ? img.wallpaperPng(card, url, labels) : img.walletCardPng(card, url, labels)
}

/**
 * The two downloads (01 §10), each showing a small preview of the real image. Previews are drawn
 * once the page is idle and reused for the download, so tapping saves at once.
 */
export function EmergencyDownloads({ card, publicUrl }: { card: EmergencyCardDto; publicUrl: string }) {
  const { t, locale } = useI18n()
  const [busy, setBusy] = useState<Kind | null>(null)
  const [made, setMade] = useState<Partial<Record<Kind, Made>>>({})
  const madeRef = useRef(made)
  madeRef.current = made
  const key = `${publicUrl}|${card.updatedAt}|${locale}`
  const labels: ImageLabels = {
    title: t('emergency.img.title'),
    blood: t('emergency.img.blood'),
    allergies: t('emergency.img.allergies'),
    none: t('emergency.img.none'),
    scan: t('emergency.img.scan'),
    call: t('emergency.img.call'),
  }
  const labelsRef = useRef(labels)
  labelsRef.current = labels
  const cardRef = useRef(card)
  cardRef.current = card

  useEffect(() => {
    let live = true
    const run = async () => {
      for (const kind of ['wall', 'wallet'] as const) {
        if (!live) return
        try {
          const blob = await make(kind, cardRef.current, publicUrl, labelsRef.current)
          if (!live) return
          const url = URL.createObjectURL(blob)
          setMade((m) => {
            const old = m[kind]
            if (old) URL.revokeObjectURL(old.url)
            return { ...m, [kind]: { key, blob, url } }
          })
        } catch {
          /* the preview is a nicety; the button still makes the image on tap */
        }
      }
    }
    const id = setTimeout(
      () => ('requestIdleCallback' in window ? window.requestIdleCallback(() => void run()) : void run()),
      300,
    )
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [key, publicUrl])

  // free the previews when leaving the page
  useEffect(
    () => () => {
      for (const m of Object.values(madeRef.current)) if (m) URL.revokeObjectURL(m.url)
    },
    [],
  )

  const save = async (kind: Kind) => {
    setBusy(kind)
    try {
      const ready = made[kind]
      const blob = ready?.key === key ? ready.blob : await make(kind, card, publicUrl, labels)
      const { download } = await import('~/lib/emergency-images')
      const slug = card.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()
      download(blob, `jotno-emergency-${slug}-${kind === 'wall' ? 'wallpaper' : 'wallet-card'}.png`)
    } catch {
      toast.error(t('errors.INTERNAL'))
    } finally {
      setBusy(null)
    }
  }

  const preview = (kind: Kind) => {
    const m = made[kind]
    return m?.key === key ? m.url : null
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
      {(
        [
          ['wall', Smartphone, 'wallpaper', 'wallpaperHint'],
          ['wallet', CreditCard, 'wallet', 'walletHint'],
        ] as const
      ).map(([kind, Icon, label, hint]) => {
        const src = preview(kind)
        return (
          <button
            key={kind}
            type="button"
            disabled={busy !== null}
            onClick={() => void save(kind)}
            className="press hover-lift flex items-center gap-4 rounded-card border border-line bg-surface p-3 text-left disabled:opacity-60"
          >
            <span className="flex h-32 w-20 shrink-0 items-center justify-center rounded-input bg-sunken md:w-24">
              {kind === 'wall' ? (
                <span className="flex h-[112px] w-[54px] items-center justify-center overflow-hidden rounded-[10px] border-[3px] border-ink bg-ink">
                  {src ? (
                    <img src={src} alt="" className="size-full object-cover" />
                  ) : (
                    <Icon size={22} aria-hidden className="text-on-primary opacity-70" />
                  )}
                </span>
              ) : (
                <span className="border border-line flex aspect-[1011/638] w-[72px] items-center justify-center overflow-hidden rounded-[6px] bg-white ring-1 ring-line md:w-[84px]">
                  {src ? (
                    <img src={src} alt="" className="size-full object-cover" />
                  ) : (
                    <Icon size={22} aria-hidden className="text-black/50" />
                  )}
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1 py-1 pr-1">
              <span className="block font-semibold text-ink">{t(`emergency.qr.${label}`)}</span>
              <span className="mt-1 block text-sm text-ink-2">{t(`emergency.qr.${hint}`)}</span>
              <span className="mt-3 inline-flex size-10 items-center justify-center rounded-full bg-primary text-on-primary">
                {busy === kind ? <Spinner /> : <Download size={18} aria-hidden />}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
