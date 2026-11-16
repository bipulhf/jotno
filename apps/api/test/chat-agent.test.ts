import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import type { ChatModel, ChatRunInput } from '@jotno/ai/types'
import { clock } from '@jotno/shared/clock'
import type { ChatActionDto, ChatStreamEvent, ChatThreadDetailDto, ChatThreadDto } from '@jotno/shared/types/chat'
import type { UsageDto } from '@jotno/shared/types/records'
import type { ReminderDto } from '@jotno/shared/types/reminders'
import { sql } from '../src/db'
import { setChatModelForTests } from '../src/services/ai'
import { chatCacheKey, doctorLineFor, setStopCheckForTests } from '../src/services/chat'
import { type Client, errCode, type FamilyBasic, loginAs, resetAll, seed } from './helpers'

type Fam = FamilyBasic & { records: { bipulNapa: string; abbuPrivate: string; abbuEcg: string } }
let fam: Fam
let owner: Client
let abbu: Client

beforeEach(async () => {
  await resetAll()
  fam = await seed<Fam>('family_with_records')
  owner = await loginAs('01711000001')
  abbu = await loginAs('01711000003')
})

async function ask(c: Client, threadId: string, question: string, recordIds?: string[]) {
  const res = await c.raw('POST', `/api/v1/chat/threads/${threadId}/messages`, {
    text: question,
    ...(recordIds ? { recordIds } : {}),
  })
  expect(res.status).toBe(200)
  const events = (await res.text())
    .split('\n')
    .filter((l) => l.startsWith('data: '))
    .map((l) => JSON.parse(l.slice(6)) as ChatStreamEvent)
  return { events, text: events.map((e) => (e.type === 'delta' ? e.text : '')).join('') }
}
const newThread = async (c: Client) => (await c.post<ChatThreadDto>('/api/v1/chat/threads')).body.id
const actionsOf = (events: ChatStreamEvent[]) =>
  events.flatMap((e) => (e.type === 'action' ? [e.action] : [])) as ChatActionDto[]

describe('agentic chat', () => {
  test('the answer streams in pieces, shows each tool step and ends by pointing to a doctor', async () => {
    const t = await newThread(owner)
    const { events, text } = await ask(owner, t, 'What medicines is Ammu taking?')
    expect(events.filter((e) => e.type === 'delta').length).toBeGreaterThan(3)
    const steps = events.filter((e) => e.type === 'step')
    expect(steps.some((s) => s.type === 'step' && s.tool === 'list_family_members' && s.status === 'running')).toBe(
      true,
    )
    expect(steps.some((s) => s.type === 'step' && s.status === 'done')).toBe(true)
    expect(text).toMatch(/consult your doctor|confirm with your doctor/i)
    const saved = await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)
    const answer = saved.body.messages.at(-1)
    expect(answer?.steps.length).toBeGreaterThan(0)
    expect(answer?.steps.every((s) => s.status === 'done' || s.status === 'error')).toBe(true)
  })

  test('the doctor line is added once, in the answer language', () => {
    expect(doctorLineFor('আম্মুর শেষ রিপোর্ট ১২ অক্টোবর।', 'en')).toBe('এ বিষয়ে সবসময় আপনার ডাক্তারের পরামর্শ নিন।')
    expect(doctorLineFor('The last report was on 12 October.', 'bn')).toBe('Always consult your doctor about this.')
    expect(doctorLineFor('Done. Please confirm with your doctor or pharmacist.', 'en')).toBeNull()
    expect(doctorLineFor('হয়ে গেছে। এ বিষয়ে আপনার ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।', 'bn')).toBeNull()
  })

  test('the prompt cache key is per family and carries no family id', () => {
    const id = '0b6f3c1e-9d2a-4c55-8a51-2f3e7d9c1a01'
    const key = chatCacheKey(id)
    expect(key).toMatch(/^chat-[0-9a-f]{8}-[0-9a-f]{16}$/)
    expect(key).not.toContain(id.slice(0, 8))
    expect(chatCacheKey(id)).toBe(key)
    expect(chatCacheKey('5d1c7e0a-1b2c-4d3e-8f40-516273849abc')).not.toBe(key)
  })

  test('a prepared reminder does nothing until confirmed, then exists once', async () => {
    const t = await newThread(owner)
    const { events, text } = await ask(owner, t, 'Remind Ammu about her night medicine')
    const [action] = actionsOf(events)
    expect(action?.kind).toBe('reminder')
    expect(action?.status).toBe('pending')
    expect(action?.memberId).toBe(fam.members.ammu.memberId)
    expect(text).toContain('Confirm')
    const before = await owner.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')
    expect(before.body.reminders.some((r) => r.title.includes('night medicine'))).toBe(false)

    const ok = await owner.post<ChatActionDto>(`/api/v1/chat/actions/${action?.id}/confirm`)
    expect(ok.status).toBe(200)
    expect(ok.body.status).toBe('confirmed')
    expect(ok.body.result?.reminderId).toBeTruthy()
    const after = await owner.get<{ reminders: ReminderDto[] }>('/api/v1/reminders')
    expect(after.body.reminders.filter((r) => r.title.includes('night medicine')).length).toBe(1)

    const again = await owner.post(`/api/v1/chat/actions/${action?.id}/confirm`)
    expect(again.status).toBe(409)
    // the thread remembers the action and its outcome
    const saved = await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)
    expect(saved.body.messages.at(-1)?.actions[0]?.status).toBe('confirmed')
  })

  test('a prepared doctor link gives its address once confirmed; a cancelled action cannot be confirmed', async () => {
    const t = await newThread(owner)
    const { events } = await ask(owner, t, 'Make a doctor link for Abbu')
    const [link] = actionsOf(events)
    expect(link?.kind).toBe('share_link')
    if (link?.preview.kind !== 'share_link') throw new Error('expected a share preview')
    expect(link.preview.records.length).toBeGreaterThan(0)
    const ok = await owner.post<ChatActionDto>(`/api/v1/chat/actions/${link.id}/confirm`)
    expect(ok.body.result?.url).toMatch(/\/s\//)

    const t2 = await newThread(owner)
    const [reminder] = actionsOf((await ask(owner, t2, 'Remind Ammu about her night medicine')).events)
    const cancel = await owner.post<ChatActionDto>(`/api/v1/chat/actions/${reminder?.id}/cancel`)
    expect(cancel.body.status).toBe('cancelled')
    const late = await owner.post(`/api/v1/chat/actions/${reminder?.id}/confirm`)
    expect(late.status).toBe(409)
    expect(errCode(late)).toBe('CONFLICT')
  })

  test('nothing is prepared for a member the user cannot manage', async () => {
    const t = await newThread(abbu)
    const { events } = await ask(abbu, t, 'Remind Ammu about her night medicine')
    expect(actionsOf(events)).toEqual([])
    expect(events.some((e) => e.type === 'step' && e.tool === 'propose_reminder' && e.status === 'error')).toBe(true)
  })

  test('only the user who asked can confirm', async () => {
    const t = await newThread(owner)
    const [action] = actionsOf((await ask(owner, t, 'Remind Ammu about her night medicine')).events)
    const other = await abbu.post(`/api/v1/chat/actions/${action?.id}/confirm`)
    expect(other.status).toBe(404)
  })

  test('attached records are read and cited; one the user cannot see is left out', async () => {
    const t = await newThread(owner)
    const { events, text } = await ask(owner, t, 'What is in these?', [fam.records.bipulNapa, fam.records.abbuPrivate])
    const cited = events.flatMap((e) => (e.type === 'citation' ? [e.recordId] : []))
    expect(text).not.toContain('undefined')
    expect(cited).toEqual([fam.records.bipulNapa])
    const saved = await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)
    const question = saved.body.messages.find((m) => m.role === 'user')
    expect(question?.refs.map((r) => r.recordId)).toEqual([fam.records.bipulNapa])
    expect(question?.refs[0]?.memberName).toBeTruthy()
  })

  test('more than five attached records is refused', async () => {
    const t = await newThread(owner)
    const res = await owner.raw('POST', `/api/v1/chat/threads/${t}/messages`, {
      text: 'Hi',
      recordIds: Array.from({ length: 6 }, () => fam.records.bipulNapa),
    })
    expect(res.status).toBe(400)
  })
})

describe('an answer outlives the connection that asked for it', () => {
  const usage = { inputTokens: 10, outputTokens: 5, model: 'fake-chat', provider: 'fake' as const }
  const events = (body: string) =>
    body
      .split('\n')
      .filter((l) => l.startsWith('data: '))
      .map((l) => JSON.parse(l.slice(6)) as ChatStreamEvent)
  const questions = async () => (await owner.get<UsageDto>('/api/v1/family/usage')).body.aiQuestions
  const thread = async (t: string) => (await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)).body
  const saved = async (t: string) => {
    for (let i = 0; i < 100 && (await thread(t)).answering; i++) await Bun.sleep(20)
    return thread(t)
  }
  /** Writes its first part, then waits to be let go (or stopped) before the second. */
  const slowModel = () => {
    const go = Promise.withResolvers<void>()
    const model: ChatModel = {
      run: async (input: ChatRunInput) => {
        input.onText('First part. ')
        await Promise.race([
          go.promise,
          new Promise((_, reject) => input.signal?.addEventListener('abort', () => reject(input.signal?.reason))),
        ])
        input.onText('Second part.')
        return { text: 'First part. Second part.', usage }
      },
    }
    setChatModelForTests(model)
    return go
  }
  afterEach(() => {
    setChatModelForTests(null)
    setStopCheckForTests(null)
  })

  test('the connection drops mid-answer: the answer is still written in full, saved and counted once', async () => {
    const go = slowModel()
    const before = await questions()
    const t = await newThread(owner)
    const res = await owner.raw('POST', `/api/v1/chat/threads/${t}/messages`, { text: 'napa' })
    const reader = res.body!.getReader()
    const dec = new TextDecoder()
    let seen = ''
    while (!seen.includes('First part')) {
      const { value, done } = await reader.read()
      if (done) break
      seen += dec.decode(value, { stream: true })
    }
    await reader.cancel() // the phone lost its signal
    const during = await thread(t)
    expect(during.answering).toBe(true)
    expect(during.messages.map((m) => m.role)).toEqual(['user'])
    // a second question has to wait, and is not counted
    const second = await owner.post(`/api/v1/chat/threads/${t}/messages`, { text: 'again' })
    expect(second.status).toBe(409)
    expect(errCode(second)).toBe('ANSWER_IN_PROGRESS')
    go.resolve()
    const after = await saved(t)
    expect(after.answering).toBe(false)
    expect(after.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(after.messages[1]?.content).toContain('First part. Second part.')
    expect(await questions()).toBe(before + 1)
  })

  test('Stop ends the answer at the server; what was written is kept and the question stays counted', async () => {
    slowModel()
    setStopCheckForTests(20)
    const before = await questions()
    const t = await newThread(owner)
    const res = await owner.raw('POST', `/api/v1/chat/threads/${t}/messages`, { text: 'napa' })
    const stop = await owner.post<{ stopping: boolean }>(`/api/v1/chat/threads/${t}/stop`)
    expect(stop.body.stopping).toBe(true)
    const ev = events(await res.text())
    const text = ev.map((e) => (e.type === 'delta' ? e.text : '')).join('')
    expect(text).toContain('First part.')
    expect(text).not.toContain('Second part.')
    expect(ev.at(-1)).toMatchObject({ type: 'done' })
    const after = await thread(t)
    expect(after.answering).toBe(false)
    expect(after.messages[1]?.content).toContain('First part.')
    expect(await questions()).toBe(before + 1)
    // nothing is being answered now, so there is nothing to stop
    expect((await owner.post<{ stopping: boolean }>(`/api/v1/chat/threads/${t}/stop`)).body.stopping).toBe(false)
    expect((await abbu.post(`/api/v1/chat/threads/${t}/stop`)).status).toBe(404)
  })

  test('an answer that comes out empty is not saved or counted, and the person is told', async () => {
    setChatModelForTests({ run: async () => ({ text: '', usage }) })
    const before = await questions()
    const t = await newThread(owner)
    const r = await ask(owner, t, 'napa')
    expect(r.events.at(-1)).toMatchObject({ type: 'error', code: 'AI_ERROR' })
    const after = await thread(t)
    expect(after.messages.map((m) => m.role)).toEqual(['user'])
    expect(await questions()).toBe(before)
  })

  test('a mark left by a process that died while answering stops holding the thread after a while', async () => {
    const t = await newThread(owner)
    const longAgo = new Date(clock.nowMs() - 10 * 60_000).toISOString()
    await sql()`update chat_threads set answering_since = ${longAgo}::timestamptz where id = ${t}`
    expect((await thread(t)).answering).toBe(false)
    const r = await ask(owner, t, 'napa')
    expect(r.events.at(-1)).toMatchObject({ type: 'done' })
    expect((await thread(t)).answering).toBe(false)
  })
})
