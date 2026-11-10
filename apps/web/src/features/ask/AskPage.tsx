import { useNavigate } from '@tanstack/react-router'
import { History, MessageSquarePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AppBar } from '~/components/ui/AppBar'
import { IconButton } from '~/components/ui/IconButton'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { useT } from '~/i18n/context'
import { clean } from '~/lib/search-params'
import { ChatMode } from './ChatMode'
import { ResultsMode } from './ResultsMode'
import { type AskMode, lastMode, saveMode } from './search-prefs'
import { ThreadsDrawer } from './ThreadsDrawer'

export type AskSearch = { mode?: AskMode | undefined; thread?: string | undefined }

/** Ask tab: Chat | Results; the last-used mode is remembered per device (01 §6). */
export function AskPage({ search }: { search: AskSearch }) {
  const t = useT()
  const navigate = useNavigate()
  const [drawer, setDrawer] = useState(false)
  const mode: AskMode = search.mode ?? lastMode()
  useEffect(() => saveMode(mode), [mode])
  const go = (patch: Partial<AskSearch>) =>
    void navigate({ to: '/app/ask', search: clean({ ...search, mode, ...patch }), replace: true })
  return (
    <>
      <AppBar
        title={t('nav.ask')}
        action={
          mode === 'chat' ? (
            <span className="flex">
              {search.thread ? (
                <IconButton
                  label={t('ask.newChat')}
                  icon={<MessageSquarePlus size={22} aria-hidden />}
                  onClick={() => go({ mode: 'chat', thread: undefined })}
                />
              ) : null}
              <IconButton
                label={t('ask.threads')}
                icon={<History size={22} aria-hidden />}
                onClick={() => setDrawer(true)}
              />
            </span>
          ) : null
        }
      />
      <div className="mx-auto max-w-[760px] space-y-4 px-4 pt-3">
        <SegmentedControl
          label={t('ask.mode')}
          value={mode}
          onChange={(m) => go({ mode: m, thread: m === 'chat' ? search.thread : undefined })}
          segments={[
            { value: 'chat', label: t('ask.chat') },
            { value: 'results', label: t('ask.results') },
          ]}
        />
        {mode === 'chat' ? <ChatMode threadId={search.thread} /> : <ResultsMode />}
      </div>
      <ThreadsDrawer
        open={drawer}
        onOpenChange={setDrawer}
        current={search.thread}
        onPick={(id) => {
          setDrawer(false)
          go({ mode: 'chat', thread: id })
        }}
        onNew={() => {
          setDrawer(false)
          go({ mode: 'chat', thread: undefined })
        }}
      />
    </>
  )
}
