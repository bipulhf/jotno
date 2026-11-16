import type { MemberDto } from '@jotno/shared/types/api'
import { Heart, Plus, ShieldCheck } from 'lucide-react'
import { useAddSheet } from '~/components/shell/add-sheet-context'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useT } from '~/i18n/context'

/** Desktop introduction, using the family's real profiles and the existing upload flow. */
export function DesktopHomeWelcome({ members, familyName }: { members: MemberDto[]; familyName: string }) {
  const t = useT()
  const add = useAddSheet()
  return (
    <Card className="home-welcome">
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm">
          <Heart size={17} aria-hidden />
          {t('home.desktop.label')}
        </p>
        <h2 className="max-w-[17ch] text-[1.75rem] leading-tight font-semibold tracking-tight">
          {t('home.desktop.title')}
        </h2>
        <p className="max-w-[34ch] text-sm">{t('home.desktop.body')}</p>
        <Button icon={<Plus size={18} aria-hidden />} onClick={add.open}>
          {t('shell.addRecord')}
        </Button>
      </div>
      {members.length ? (
        <div className="max-w-[17rem] space-y-5 text-center">
          <p className="text-sm font-medium">{familyName}</p>
          <div className="home-welcome-family">
            {members.slice(0, 4).map((m) => (
              <div key={m.id}>
                <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={56} />
                <span className="max-w-16 truncate text-xs">{m.name}</span>
              </div>
            ))}
          </div>
          <p className="flex items-center justify-center gap-1.5 text-xs">
            <ShieldCheck size={16} aria-hidden />
            {t('shell.privacy')}
          </p>
        </div>
      ) : null}
    </Card>
  )
}
