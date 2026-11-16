import { formatDate } from '@jotno/shared/format'
import type { ChatMessageDto, ChatRefDto, ChatThreadDetailDto, ChatThreadDto } from '@jotno/shared/types/chat'
import type { RecordDetailDto } from '@jotno/shared/types/records'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowUp, MessageCircleQuestion, Paperclip, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ChatSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { Sheet } from '~/components/ui/Sheet'
import { useKeyboardInset } from '~/hooks/use-keyboard-inset'
import { useI18n } from '~/i18n/context'
import { track } from '~/lib/analytics'
import { ApiError, api, errorMessage } from '~/lib/api'
import { useFamily } from '~/lib/queries'
import { rk, useUsage } from '~/lib/record-queries'
import { RecordDetailPage } from '../records/RecordDetailPage'
import { ActionCard } from './ActionCard'
import { AnswerRating } from './AnswerRating'
import { AssistantMessage } from './ChatMessage'
import { ChatSteps } from './ChatSteps'
import { streamAnswer } from './chat-stream'
import { RecordPickerSheet } from './RecordPickerSheet'
import { RecordRefChip } from './RecordRefChip'
import { suggestedQuestions } from './suggestions'
import { threadsKey } from './ThreadList'

type Live = ChatMessageDto & { streaming?: boolean; failed?: boolean }

/**
 * After a request that got no response: whether the question reached the server all the same. `known` is how many
 * messages the thread held before it was sent.
 */
async function questionArrived(threadId: string, question: string, known: number): Promise<boolean> {
  try {
    const th = await api.get<ChatThreadDetailDto>(`/chat/threads/${threadId}`)
    const asked = th.messages.findLast((m) => m.role === 'user')?.content === question
    return th.answering || (th.messages.length > known && asked)
  } catch {
    return false
  }
}

/** The place an answer goes while it is being written. */
const pendingAnswer = (at: string): Live => ({
  id: `a-${at}`,
  role: 'assistant',
  content: '',
  citations: [],
  charts: [],
  steps: [],
  actions: [],
  refs: [],
  rating: null,
  createdAt: at,
  streaming: true,
})

/** Chat mode (01 §6.2): streamed answers with citation chips, inline charts, Stop, quota meter. */
export function ChatMode({
  threadId,
  attachRecord,
  onAttached,
}: {
  threadId: string | undefined
  /** A record to attach to the next question ("Ask about this record"). */
  attachRecord?: string | undefined
  onAttached?: (() => void) | undefined
}) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const family = useFamily()
  const usage = useUsage()
  const keyboard = useKeyboardInset()
  const [messages, setMessages] = useState<Live[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [record, setRecord] = useState<ChatRefDto | null>(null)
  const [refs, setRefs] = useState<ChatRefDto[]>([])
  const [picker, setPicker] = useState(false)
  const [limit, setLimit] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const skipLoad = useRef<string | null>(null)
  /** When the last question sent from here stopped streaming: that thread's data fetched before it is out of date. */
  const settled = useRef<{ id: string | undefined; at: number }>({ id: undefined, at: 0 })
  /** This screen is waiting for an answer it is not receiving (the connection dropped, or the chat was reopened). */
  const waited = useRef(false)
  const userStopped = useRef(false)
  /** The thread being answered, known before the address has it (a chat started with this question). */
  const liveThread = useRef<string | undefined>(undefined)

  const thread = useQuery({
    queryKey: ['chat', 'thread', threadId],
    enabled: Boolean(threadId) && skipLoad.current !== threadId,
    queryFn: () => api.get<ChatThreadDetailDto>(`/chat/threads/${threadId}`),
    // an answer still being written at the server is watched until it is saved
    refetchInterval: (q) => (q.state.data?.answering ? 2000 : false),
  })
  useEffect(() => {
    if (threadId) return
    setMessages([])
    // a thread made during this visit must load from the server when it is opened again
    skipLoad.current = null
  }, [threadId])
  useEffect(() => {
    const data = thread.data
    if (!data || busy) return
    if (data.id === settled.current.id && thread.dataUpdatedAt < settled.current.at) return
    if (data.answering) {
      // keep what is on screen (the part that arrived before the connection dropped), or show the thread with a
      // place for the answer
      waited.current = true
      setMessages((ms) =>
        ms.some((m) => m.streaming) ? ms : [...data.messages, pendingAnswer(new Date().toISOString())],
      )
      return
    }
    // waited for an answer that never came (and was not stopped here): say so under the question
    const unanswered = waited.current && !userStopped.current && data.messages.at(-1)?.role === 'user'
    waited.current = false
    userStopped.current = false
    setMessages(
      unanswered
        ? [...data.messages, { ...pendingAnswer(new Date().toISOString()), streaming: false, failed: true }]
        : data.messages,
    )
  }, [thread.data, thread.dataUpdatedAt, busy])
  // the thread can't be reached while waiting: stop showing the answer as being written
  useEffect(() => {
    if (thread.isError && !busy) setMessages((ms) => ms.map((m) => (m.streaming ? { ...m, streaming: false } : m)))
  }, [thread.isError, busy])
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the newest text
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages])
  useEffect(() => () => abort.current?.abort(), [])
  const attached = useRef(onAttached)
  attached.current = onAttached
  // "Ask about this record": the record waits in the composer for the question
  useEffect(() => {
    if (!attachRecord || !family.data) return
    const members = family.data.members
    let live = true
    void api
      .get<RecordDetailDto>(`/records/${attachRecord}`)
      .then((r) => {
        if (!live) return
        const ref: ChatRefDto = {
          recordId: r.id,
          recordType: r.type,
          recordDate: r.recordDate,
          title: r.title,
          memberName: members.find((m) => m.id === r.memberId)?.name ?? '',
        }
        setRefs((rs) => (rs.some((x) => x.recordId === r.id) ? rs : [...rs, ref].slice(-5)))
        area.current?.focus()
      })
      .catch((e: unknown) => toast.error(errorMessage(e, t)))
      .finally(() => attached.current?.())
    return () => {
      live = false
    }
  }, [attachRecord, family.data, t])

  const u = usage.data
  const nearLimit = u ? u.aiQuestions >= u.aiQuestionsLimit * 0.8 : false
  const patchLast = (fn: (m: Live) => Live) => setMessages((ms) => ms.map((m, i) => (i === ms.length - 1 ? fn(m) : m)))

  // an answer is under way: one sent from here, or one still being written at the server
  const working = busy || messages.some((m) => m.streaming)
  const waiting = !busy && Boolean(thread.data?.answering)

  /** Read the answer from the thread once the server has saved it. */
  const awaitSaved = (lost: boolean) => {
    waited.current = lost
    skipLoad.current = null
  }

  const stop = () => {
    // the thread a question sent from here is streaming into, else the open one
    const id = busy ? liveThread.current : threadId
    userStopped.current = true
    // the answer is written at the server whether or not this screen listens, so stopping is asked for there
    if (id) void api.post(`/chat/threads/${id}/stop`).catch(() => {})
    abort.current?.abort()
  }

  const send = async (raw: string) => {
    const question = raw.trim()
    if (!question || working) return
    const attached = refs
    // messages the thread already holds (a "couldn't answer" line is only on this screen)
    const known = messages.filter((m) => !m.failed).length
    setBusy(true)
    let id = threadId
    try {
      if (!id) {
        const th = await api.post<ChatThreadDto>('/chat/threads')
        id = th.id
        skipLoad.current = id
        void navigate({ to: '/app/ask', search: { mode: 'chat', thread: id }, replace: true })
      }
      const now = new Date().toISOString()
      setText('')
      setRefs([])
      setMessages((ms) => [
        ...ms,
        {
          id: `u-${now}`,
          role: 'user',
          content: question,
          citations: [],
          charts: [],
          steps: [],
          actions: [],
          refs: attached,
          rating: null,
          createdAt: now,
        },
        pendingAnswer(now),
      ])
      // what kind of question, never its words
      track('question_asked', {
        script: /[ঀ-৿]/.test(question) ? 'bangla' : 'latin',
        length: question.length < 40 ? 'short' : question.length < 120 ? 'medium' : 'long',
        new_chat: !threadId,
        records: attached.length,
      })
      const ctrl = new AbortController()
      abort.current = ctrl
      liveThread.current = id
      userStopped.current = false
      const outcome = await streamAnswer(
        id,
        question,
        attached.map((r) => r.recordId),
        (e) => {
          if (e.type === 'delta') patchLast((m) => ({ ...m, content: m.content + e.text }))
          else if (e.type === 'citation') {
            const { type: _t, ...c } = e
            patchLast((m) => ({ ...m, citations: [...m.citations, c] }))
          } else if (e.type === 'chart') {
            const { type: _t, ...c } = e
            patchLast((m) => ({ ...m, charts: [...m.charts, c] }))
          } else if (e.type === 'step') {
            const { type: _t, ...st } = e
            patchLast((m) => ({
              ...m,
              steps: m.steps.some((x) => x.id === st.id)
                ? m.steps.map((x) => (x.id === st.id ? st : x))
                : [...m.steps, st],
            }))
          } else if (e.type === 'action') patchLast((m) => ({ ...m, actions: [...m.actions, e.action] }))
          else if (e.type === 'done') {
            patchLast((m) => {
              track('answer_received', { steps: m.steps.length, actions: m.actions.length, cited: m.citations.length })
              return { ...m, id: e.messageId, streaming: false }
            })
          } else if (e.type === 'error') {
            track('answer_failed')
            patchLast((m) => ({ ...m, streaming: false, failed: true }))
          }
        },
        ctrl.signal,
      )
      if (outcome === 'finished') patchLast((m) => ({ ...m, streaming: false }))
      // stopped or cut off: the server saves what it wrote (a dropped connection does not end the answer), so the
      // answer stays marked as being written until the thread is read again
      else awaitSaved(outcome === 'interrupted')
    } catch (e) {
      // the question may have arrived although nothing came back: then it is in the thread, being answered
      if (e instanceof ApiError && e.code === 'NETWORK' && id && (await questionArrived(id, question, known))) {
        awaitSaved(true)
        return
      }
      setMessages((ms) => ms.filter((m) => !(m.role === 'assistant' && m.streaming && !m.content)))
      if (e instanceof ApiError && e.code === 'AI_QUESTION_LIMIT') setLimit(true)
      else toast.error(errorMessage(e, t))
      setText(question)
      setRefs(attached)
    } finally {
      abort.current = null
      settled.current = { id, at: Date.now() }
      setBusy(false)
      await qc.invalidateQueries({ queryKey: rk.usage })
      await qc.invalidateQueries({ queryKey: threadsKey })
      if (id) await qc.invalidateQueries({ queryKey: ['chat', 'thread', id] })
    }
  }

  const grow = () => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 5 * 26 + 24)}px`
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: resize with the text
  useEffect(grow, [text])

  const suggestions = family.data ? suggestedQuestions(family.data.members, t) : []
  const loading = Boolean(threadId) && thread.isPending && !messages.length

  return (
    // fills the screen so the composer sits right above the nav even when the chat is short
    <div className="flex min-h-[calc(100dvh-56px-64px-env(safe-area-inset-bottom)-76px)] flex-col md:min-h-[calc(100dvh-56px-76px)] lg:min-h-[calc(100dvh-64px-12px)]">
      <div className="flex-1 space-y-5 pb-4">
        {loading ? (
          <ChatSkeleton />
        ) : thread.isError && !messages.length ? (
          <ErrorState message={errorMessage(thread.error, t)} onRetry={() => void thread.refetch()} />
        ) : !messages.length ? (
          <section className="animate-enter space-y-4 pt-2 md:space-y-6 md:pt-[8vh]">
            <div className="flex items-start gap-3 md:flex-col md:items-center md:gap-4 md:text-center">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-tint text-primary md:size-16 md:rounded-3xl md:bg-lilac md:text-on-accent">
                <MessageCircleQuestion size={22} aria-hidden className="md:size-8" />
              </span>
              <div className="space-y-1">
                <h2 className="hidden font-heading text-2xl font-semibold text-heading md:block">
                  {t('ask.introTitle')}
                </h2>
                <p className="pt-2 text-ink md:pt-0 md:text-ink-2">{t('ask.intro')}</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-2 md:grid md:grid-cols-2 md:gap-3">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="press min-h-11 rounded-card border border-line bg-surface px-4 py-2 text-left text-ink hover:bg-sunken md:hover-lift md:flex md:h-full md:min-h-16 md:w-full md:items-center md:p-4"
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="text-sm text-ink-2 md:text-center">{t('ask.disclaimer')}</p>
          </section>
        ) : (
          <ol className="space-y-5" aria-live="polite" aria-label={t('ask.conversation')}>
            {messages.map((m) =>
              m.role === 'user' ? (
                <li key={m.id} className="flex flex-col items-end gap-1.5">
                  {m.refs.length ? (
                    <ul className="flex max-w-[85%] flex-wrap justify-end gap-1.5" aria-label={t('ask.attachedLabel')}>
                      {m.refs.map((r) => (
                        <li key={r.recordId} className="max-w-full">
                          <RecordRefChip value={r} onOpen={() => setRecord(r)} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="max-w-[85%] rounded-card rounded-br-md bg-tint px-4 py-2.5 whitespace-pre-line text-ink">
                    {m.content}
                  </p>
                </li>
              ) : (
                <li key={m.id} className="space-y-3">
                  <ChatSteps steps={m.steps} working={Boolean(m.streaming)} />
                  {m.streaming && waiting ? <p className="text-sm text-ink-2">{t('ask.stillAnswering')}</p> : null}
                  {m.failed && !m.content ? (
                    <p className="text-high">{t('ask.failed')}</p>
                  ) : m.content || !m.streaming ? (
                    <AssistantMessage
                      content={m.content}
                      citations={m.citations}
                      charts={m.charts}
                      streaming={m.streaming}
                      onOpenRecord={setRecord}
                    />
                  ) : null}
                  {m.actions.map((a) => (
                    <ActionCard
                      key={a.id}
                      action={a}
                      onChange={(next) =>
                        setMessages((ms) =>
                          ms.map((x) =>
                            x.id === m.id ? { ...x, actions: x.actions.map((y) => (y.id === next.id ? next : y)) } : x,
                          ),
                        )
                      }
                    />
                  ))}
                  {threadId && m.content && !m.streaming && !m.id.startsWith('a-') ? (
                    <AnswerRating
                      threadId={threadId}
                      messageId={m.id}
                      value={m.rating}
                      onChange={(rating) => setMessages((ms) => ms.map((x) => (x.id === m.id ? { ...x, rating } : x)))}
                    />
                  ) : null}
                </li>
              ),
            )}
          </ol>
        )}
        <div ref={end} />
      </div>

      <div
        style={keyboard ? { bottom: keyboard } : undefined}
        className={
          keyboard
            ? 'fixed inset-x-0 z-30 border-t border-line bg-surface px-4 py-2'
            : 'sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 -mx-4 border-t border-line bg-surface/95 px-4 pt-2 pb-2 backdrop-blur-sm md:bottom-3 md:mx-0 md:mb-3 md:rounded-panel md:border md:px-3 md:py-2.5 md:shadow-float md:focus-within:border-primary md:focus-within:ring-2 md:focus-within:ring-primary/30'
        }
      >
        <div className="mx-auto max-w-[720px] space-y-2 md:max-w-none">
          {nearLimit && u ? (
            <QuotaMeter
              lifetime={u.quotaPeriod === 'lifetime'}
              label={t('ask.quota')}
              used={u.aiQuestions}
              limit={u.aiQuestionsLimit}
            />
          ) : null}
          {refs.length ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={t('ask.attachedLabel')}>
              {refs.map((r) => (
                <li key={r.recordId} className="max-w-full">
                  <RecordRefChip
                    value={r}
                    onOpen={() => setRecord(r)}
                    onRemove={() => setRefs((rs) => rs.filter((x) => x.recordId !== r.recordId))}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void send(text)
            }}
          >
            <button
              type="button"
              onClick={() => setPicker(true)}
              disabled={working}
              aria-label={t('ask.attach')}
              className="press inline-flex size-12 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-sunken hover:text-ink disabled:text-ink-3"
            >
              <Paperclip size={20} aria-hidden />
            </button>
            <label htmlFor="ask-input" className="sr-only">
              {t('ask.inputLabel')}
            </label>
            <textarea
              ref={area}
              id="ask-input"
              rows={1}
              value={text}
              enterKeyHint="send"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  matchMedia('(pointer: fine)').matches
                ) {
                  e.preventDefault()
                  void send(text)
                }
              }}
              placeholder={t('ask.inputPlaceholder')}
              className="max-h-[154px] min-h-12 flex-1 resize-none rounded-input border border-line-strong/60 bg-surface px-3 py-2.5 text-base leading-[26px] text-ink placeholder:text-ink-3 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 md:border-transparent md:bg-transparent md:px-1 md:focus:border-transparent md:focus:ring-0"
            />
            {working ? (
              <button
                type="button"
                onClick={stop}
                aria-label={t('ask.stop')}
                className="press inline-flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-surface text-primary"
              >
                <Square size={18} aria-hidden fill="currentColor" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!text.trim()}
                aria-label={t('ask.send')}
                className="press inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary disabled:bg-sunken disabled:text-ink-3"
              >
                <ArrowUp size={22} aria-hidden />
              </button>
            )}
          </form>
        </div>
      </div>

      <Sheet
        open={record !== null}
        onOpenChange={(o) => !o && setRecord(null)}
        title={
          record
            ? [
                t(`recordType.${record.recordType}`),
                record.recordDate ? formatDate(record.recordDate, locale, 'short') : null,
              ]
                .filter(Boolean)
                .join(' · ')
            : t('ask.recordSheet')
        }
        size="full"
        footer={
          record ? (
            <Button
              block
              onClick={() => void navigate({ to: '/app/records/$recordId', params: { recordId: record.recordId } })}
            >
              {t('ask.openRecord')}
            </Button>
          ) : null
        }
      >
        {record ? <RecordDetailPage key={record.recordId} recordId={record.recordId} embedded /> : null}
      </Sheet>
      <RecordPickerSheet open={picker} onOpenChange={setPicker} value={refs} onDone={setRefs} />
      <Sheet
        open={limit}
        onOpenChange={setLimit}
        title={t(u?.quotaPeriod === 'lifetime' ? 'ask.limitTitleLifetime' : 'ask.limitTitle')}
      >
        <div className="space-y-4">
          <p className="text-ink">{t(u?.quotaPeriod === 'lifetime' ? 'ask.limitBodyLifetime' : 'ask.limitBody')}</p>
          {u ? (
            <QuotaMeter
              lifetime={u.quotaPeriod === 'lifetime'}
              label={t('ask.quota')}
              used={u.aiQuestions}
              limit={u.aiQuestionsLimit}
            />
          ) : null}
          <Button
            block
            variant="secondary"
            onClick={() => void navigate({ to: '/app/ask', search: { mode: 'results' } })}
          >
            {t('ask.useResults')}
          </Button>
          <Button
            block
            variant="ghost"
            onClick={() => void navigate({ to: '/app/settings', search: { section: 'plan' } })}
          >
            {t('limits.ai.upgrade')}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
