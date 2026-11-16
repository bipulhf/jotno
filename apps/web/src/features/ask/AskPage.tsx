import { useNavigate } from '@tanstack/react-router'
import { History, MessageSquarePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AppBar } from '~/components/ui/AppBar'
import { IconButton } from '~/components/ui/IconButton'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { clean } from '~/lib/search-params'
import { ChatMode } from './ChatMode'
import { ResultsMode } from './ResultsMode'
import { type AskMode, lastMode, saveMode } from './search-prefs'
import { ThreadList } from './ThreadList'
import { ThreadsDrawer } from './ThreadsDrawer'

export type AskSearch = {
  mode?: AskMode | undefined
  thread?: string | undefined
  /** Desktop results: the record open in the right pane. */
  selected?: string | undefined
  /** Chat: a record to attach to the next question. */
  ref?: string | undefined
}

/** Ask tab: Chat | Results; the last-used mode is remembered per device (01 §6). */
export function AskPage({ search }: { search: AskSearch }) {
  const t = useT()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const [drawer, setDrawer] = useState(false)
  const mode: AskMode = search.mode ?? lastMode()
  useEffect(() => saveMode(mode), [mode])
  const go = (patch: Partial<AskSearch>) =>
    void navigate({ to: '/app/ask', search: clean({ ...search, mode, ...patch }), replace: true })
  const modeSwitch = (
    <SegmentedControl
      label={t('ask.mode')}
      value={mode}
      onChange={(m) => go({ mode: m, thread: m === 'chat' ? search.thread : undefined, selected: undefined })}
      segments={[
        { value: 'chat', label: t('ask.chat') },
        { value: 'results', label: t('ask.results') },
      ]}
    />
  )
  const pick = (id: string) => {
    setDrawer(false)
    go({ mode: 'chat', thread: id })
  }
  const fresh = () => {
    setDrawer(false)
    go({ mode: 'chat', thread: undefined })
  }
  const chat = mode === 'chat'
  return (
    <>
      <AppBar
        title={t('nav.ask')}
        action={
          <span className="flex items-center gap-1">
            {/* desktop: the mode switch sits in the bar, history beside the chat */}
            {isDesktop ? <div className="mr-2 w-[280px]">{modeSwitch}</div> : null}
            {chat && search.thread && !isDesktop ? (
              <IconButton label={t('ask.newChat')} icon={<MessageSquarePlus size={22} aria-hidden />} onClick={fresh} />
            ) : null}
            {chat && !isDesktop ? (
              <IconButton
                label={t('ask.threads')}
                icon={<History size={22} aria-hidden />}
                onClick={() => setDrawer(true)}
              />
            ) : null}
          </span>
        }
      />
      <div
        className={cn(
          'mx-auto max-w-[1400px]',
          chat &&
            isDesktop &&
            'grid grid-cols-[260px_minmax(0,1fr)] gap-6 px-6 lg:px-8 xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-8',
        )}
      >
        {chat && isDesktop ? (
          <aside aria-label={t('ask.threads')} className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col py-4">
            <ThreadList current={search.thread} onPick={pick} onNew={fresh} className="h-full" />
          </aside>
        ) : null}
        <div className={cn('mx-auto w-full space-y-4 px-4 pt-3', chat ? 'max-w-[900px] lg:px-0' : 'md:px-6 lg:px-8')}>
          {isDesktop ? null : modeSwitch}
          {chat ? (
            <ChatMode threadId={search.thread} attachRecord={search.ref} onAttached={() => go({ ref: undefined })} />
          ) : (
            <ResultsMode selected={search.selected} />
          )}
        </div>
      </div>
      {isDesktop ? null : (
        <ThreadsDrawer open={drawer} onOpenChange={setDrawer} current={search.thread} onPick={pick} onNew={fresh} />
      )}
    </>
  )
}
