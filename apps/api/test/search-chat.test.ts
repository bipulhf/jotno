import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { type ChatModel, ChatRunFailed } from '@jotno/ai/types'
import type { AdminAiQualityDto } from '@jotno/shared/types/admin'
import type { ChatStreamEvent, ChatThreadDetailDto, ChatThreadDto, LabSeriesDto } from '@jotno/shared/types/chat'
import type { SearchResultDto, UsageDto } from '@jotno/shared/types/records'
import { loadActor } from '../src/authz/actor'
import { sql } from '../src/db'
import { setChatModelForTests, setEmbedderForTests, setRerankerForTests } from '../src/services/ai'
import { reindexMissing } from '../src/services/indexing'
import { searchForChat } from '../src/services/search'
import { type Client, errCode, type FamilyBasic, loginAs, resetAll, runJobs, seed } from './helpers'

type Fam = FamilyBasic & { records: { bipulNapa: string; abbuPrivate: string; abbuEcg: string } }
let fam: Fam
let owner: Client
let abbu: Client

beforeAll(async () => {
  await resetAll()
  fam = await seed<Fam>('family_with_records')
  owner = await loginAs('01711000001')
  abbu = await loginAs('01711000003')
})
afterEach(() => {
  setChatModelForTests(null)
  setRerankerForTests(undefined)
  setEmbedderForTests(null)
})

const search = (c: Client, qs: string) => c.get<SearchResultDto>(`/api/v1/search?${qs}`)

async function ask(c: Client, threadId: string, question: string) {
  const res = await c.raw('POST', `/api/v1/chat/threads/${threadId}/messages`, { text: question })
  if (res.status !== 200)
    return { status: res.status, events: [] as ChatStreamEvent[], text: '', body: await res.json() }
  const raw = await res.text()
  const events = raw
    .split('\n')
    .filter((l) => l.startsWith('data: '))
    .map((l) => JSON.parse(l.slice(6)) as ChatStreamEvent)
  const text = events.map((e) => (e.type === 'delta' ? e.text : '')).join('')
  return { status: 200, events, text, body: null }
}
const newThread = async (c: Client) => (await c.post<ChatThreadDto>('/api/v1/chat/threads')).body.id

describe('search (results mode)', () => {
  test('"napa" and "নাপা" both find the pharmacy entry; member filter narrows', async () => {
    const en = await search(owner, 'q=napa')
    expect(en.status).toBe(200)
    expect(en.body.items.map((i) => i.id)).toContain(fam.records.bipulNapa)
    expect(en.body.terms).toEqual(['napa'] as string[])
    const bn = await search(owner, `q=${encodeURIComponent('নাপা')}`)
    expect(bn.body.items.map((i) => i.id)).toContain(fam.records.bipulNapa)
    const onlyAyaan = await search(owner, `q=napa&members=${fam.members.ayaan.memberId}`)
    expect(onlyAyaan.body.items.length).toBeGreaterThan(0)
    expect(onlyAyaan.body.items.every((i) => i.memberId === fam.members.ayaan.memberId)).toBe(true)
  })

  test('relation words and test names reach the right member; snippets show the matching line', async () => {
    const r = await search(owner, `q=${encodeURIComponent('আম্মু HbA1c')}`)
    expect(r.body.items.length).toBeGreaterThan(0)
    expect(r.body.items[0]?.memberId).toBe(fam.members.ammu.memberId)
    expect(r.body.items[0]?.snippet).toContain('HbA1c')
  })

  test("romanised and Bangla questions: question words and possessive endings don't stop the match", async () => {
    for (const q of ['ammur hba1c koto', 'আম্মুর HbA1c কত ছিল']) {
      const r = await search(owner, `q=${encodeURIComponent(q)}`)
      expect(r.body.items[0]?.memberId).toBe(fam.members.ammu.memberId)
      expect(r.body.items[0]?.snippet).toContain('HbA1c')
    }
    expect((await search(owner, 'q=koto')).status).toBe(200)
  })

  test('date range and type filters; empty query lists chronologically', async () => {
    const r = await search(owner, 'q=hba1c&from=2026-01-01&to=2026-12-31&types=test_report')
    expect(r.body.items.length).toBeGreaterThan(0)
    for (const i of r.body.items) {
      expect(i.type).toBe('test_report')
      expect((i.recordDate ?? '') >= '2026-01-01').toBe(true)
    }
    const all = await search(owner, `members=${fam.members.ayaan.memberId}`)
    const dates = all.body.items.map((i) => i.recordDate ?? '')
    expect(dates).toEqual([...dates].sort().reverse())
  })

  test('private record: hidden from the owner, found by its own member; other family sees nothing', async () => {
    const o = await search(owner, 'q=sergel')
    expect(o.body.items.map((i) => i.id)).not.toContain(fam.records.abbuPrivate)
    const a = await search(abbu, 'q=sergel')
    expect(a.body.items.map((i) => i.id)).toContain(fam.records.abbuPrivate)
    await seed('second_family')
    const karim = await loginAs('01811000001')
    expect((await search(karim, 'q=napa')).body.items).toEqual([])
  })

  test('re-indexed after an edit (new notes are searchable)', async () => {
    await owner.patch(`/api/v1/records/${fam.records.bipulNapa}`, { notes: 'zebracrossing headache' })
    await runJobs()
    const r = await search(owner, 'q=zebracrossing')
    expect(r.body.items.map((i) => i.id)).toEqual([fam.records.bipulNapa])
  })
})

describe('search index when embeddings are down', () => {
  const vectors = async (recordId: string) =>
    (
      await sql()<{ n: number; missing: number }[]>`
        select count(*)::int as n, count(*) filter (where embedding is null)::int as missing
        from search_chunks where record_id = ${recordId}`
    )[0]

  test('a record indexed meanwhile is found by its words at once and gets its vectors later', async () => {
    setEmbedderForTests({
      dimensions: 1536,
      embed: async () => {
        throw new Error('embeddings down')
      },
    })
    await owner.patch(`/api/v1/records/${fam.records.bipulNapa}`, { notes: 'quokkaword fever' })
    await runJobs()
    const r = await search(owner, 'q=quokkaword')
    expect(r.body.items.map((i) => i.id)).toEqual([fam.records.bipulNapa])
    expect(await vectors(fam.records.bipulNapa)).toEqual({ n: 1, missing: 1 })
    // the service is back: the hourly pass queues the record once, and its vectors are filled in
    setEmbedderForTests(null)
    expect(await reindexMissing()).toBe(1)
    expect(await reindexMissing()).toBe(0)
    await runJobs()
    expect(await vectors(fam.records.bipulNapa)).toEqual({ n: 1, missing: 0 })
  })

  test('a record whose indexing was lost altogether is picked up again', async () => {
    await sql()`delete from search_chunks where record_id = ${fam.records.abbuEcg}`
    await sql()`delete from jobs`
    expect((await search(owner, 'q=ECG')).body.items.some((i) => i.id === fam.records.abbuEcg)).toBe(false)
    expect(await reindexMissing(new Date('2030-01-01T00:00:00Z'))).toBe(1)
    await runJobs()
    expect((await search(owner, 'q=ECG')).body.items.some((i) => i.id === fam.records.abbuEcg)).toBe(true)
  })
})

describe('chat search reranking', () => {
  const usage = { inputTokens: 1, outputTokens: 1, model: 'fake', provider: 'fake' as const }
  const actor = async () => {
    const a = await loadActor(fam.members.bipul.userId ?? '')
    if (!a) throw new Error('no actor')
    return a
  }
  const f = { q: 'hba1c napa ecg prescription report', members: [], types: [] }

  test('more hits than asked for: the reranker picks and orders them, from record text', async () => {
    let docs: string[] = []
    setRerankerForTests({
      rerank: async (input) => {
        docs = input.docs
        // the last hit first, then the first
        return { order: [input.docs.length - 1, 0], usage }
      },
    })
    const fused = await searchForChat(await actor(), f, 20)
    expect(fused.length).toBeGreaterThan(2)
    const hits = await searchForChat(await actor(), f, 2)
    expect(docs.length).toBe(fused.length)
    expect(docs.every((d) => d.length > 0)).toBe(true)
    expect(hits.map((h) => h.id)).toEqual([fused.at(-1)?.id ?? '', fused[0]?.id ?? ''])
  })

  test('the fused order stands when the reranker fails or finds nothing relevant', async () => {
    const fused = await searchForChat(await actor(), f, 2)
    setRerankerForTests({
      rerank: async () => {
        throw new Error('down')
      },
    })
    expect((await searchForChat(await actor(), f, 2)).map((h) => h.id)).toEqual(fused.map((h) => h.id))
    setRerankerForTests({ rerank: async () => ({ order: [], usage }) })
    expect((await searchForChat(await actor(), f, 2)).map((h) => h.id)).toEqual(fused.map((h) => h.id))
  })
})

describe('chat', () => {
  test('Bangla trend question: streamed Bangla answer, chart event, citations only of returned records', async () => {
    const t = await newThread(owner)
    const r = await ask(owner, t, 'আম্মুর HbA1c কেমন বদলেছে?')
    expect(r.status).toBe(200)
    expect(r.text).toMatch(/[ঀ-৿]/)
    expect(r.text).toContain('{{c:1}}')
    const cites = r.events.filter((e) => e.type === 'citation')
    expect(cites.length).toBeGreaterThanOrEqual(2)
    const chart = r.events.find((e) => e.type === 'chart')
    expect(chart).toMatchObject({ memberId: fam.members.ammu.memberId })
    expect(r.events.at(-1)).toMatchObject({ type: 'done' })
    const thread = await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)
    expect(thread.body.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(thread.body.title).toBeTruthy()
    expect(thread.body.messages[1]?.citations.length).toBe(cites.length)
  })

  test('English find question cites the ECG; private record never cited for the owner', async () => {
    const t = await newThread(owner)
    const ecg = await ask(owner, t, "Show Abbu's last ECG report")
    const ids = ecg.events.flatMap((e) => (e.type === 'citation' ? [e.recordId] : []))
    expect(ids).toContain(fam.records.abbuEcg)
    const priv = await ask(owner, t, 'Show Abbu’s Sergel medicine')
    const privIds = priv.events.flatMap((e) => (e.type === 'citation' ? [e.recordId] : []))
    expect(privIds).not.toContain(fam.records.abbuPrivate)
    expect(priv.text).not.toContain('Sergel')
  })

  test('spending and interaction answers; interaction ends with the doctor line in the same language', async () => {
    const t = await newThread(owner)
    const cost = await ask(owner, t, 'How much did we spend in 2026?')
    expect(cost.text).toMatch(/৳[\d,]+/)
    const bn = await ask(owner, t, 'আব্বু কি নতুন ওষুধ একসাথে খেতে পারবে?')
    expect(bn.text.trim().endsWith('এ বিষয়ে আপনার ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।')).toBe(true)
    const en = await ask(owner, t, 'Can Abbu take this together with his current medicines?')
    expect(en.text.trim().endsWith('Please confirm with your doctor or pharmacist.')).toBe(true)
  })

  test('answers can be rated by their user only; the admin sees counts and tools, not text', async () => {
    const t = await newThread(owner)
    await ask(owner, t, "Show Abbu's last ECG report")
    const answer = (await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)).body.messages.at(-1)!
    expect(answer.rating).toBeNull()
    const url = `/api/v1/chat/threads/${t}/messages/${answer.id}/rating`
    expect((await abbu.put(url, { rating: 'up' })).status).toBe(404)
    const question = (await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)).body.messages[0]!
    expect((await owner.put(`/api/v1/chat/threads/${t}/messages/${question.id}/rating`, { rating: 'up' })).status).toBe(
      404,
    )
    expect((await owner.put(url, { rating: 'up' })).status).toBe(200)
    expect((await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)).body.messages.at(-1)?.rating).toBe('up')
    expect((await owner.put(url, { rating: null })).status).toBe(200)
    expect((await owner.get<ChatThreadDetailDto>(`/api/v1/chat/threads/${t}`)).body.messages.at(-1)?.rating).toBeNull()
    expect((await owner.put(url, { rating: 'down' })).status).toBe(200)
    // the rating outlives the thread, as a count
    await owner.delete(`/api/v1/chat/threads/${t}`)
    await seed('platform_admin')
    const admin = await loginAs('01999000000')
    const q = await admin.get<AdminAiQualityDto>('/api/v1/admin/ai-quality')
    expect(q.body.answers.reduce((n, a) => n + a.down, 0)).toBe(1)
    expect(q.body.downTools.map((d) => d.tool)).toContain('search_records')
    expect(JSON.stringify(q.body)).not.toMatch(/ECG|Abbu/)
  })

  test('threads are private to their user; tools never reach another family', async () => {
    const t = await newThread(owner)
    await ask(owner, t, 'napa')
    expect((await abbu.get(`/api/v1/chat/threads/${t}`)).status).toBe(404)
    expect(
      (await abbu.get<{ threads: ChatThreadDto[] }>('/api/v1/chat/threads')).body.threads.map((x) => x.id),
    ).not.toContain(t)
    expect((await ask(abbu, t, 'hello')).status).toBe(404)
    const series = await owner.get<LabSeriesDto>(
      `/api/v1/chat/lab-series?member=${fam.members.ammu.memberId}&test=hba1c`,
    )
    expect(series.body.points.length).toBe(6)
    const karim = await loginAs('01811000001')
    expect(
      (await karim.get(`/api/v1/chat/lab-series?member=${fam.members.ammu.memberId}&test=hba1c`)).status,
    ).toBeGreaterThanOrEqual(400)
  })

  test('emergency words get the 999 line first, without tools', async () => {
    const t = await newThread(owner)
    const r = await ask(owner, t, 'Abbu has chest pain right now')
    expect(r.text.startsWith('Call 999')).toBe(true)
    expect(r.events.some((e) => e.type === 'citation')).toBe(false)
  })

  test('what a chat used is recorded even when no answer came of it, at the cached price where it applies', async () => {
    await seed('platform_admin')
    const admin = await loginAs('01999000000')
    const priced = await admin.put<{ prices: { model: string; cachedInputPerMtokUsd: number | null }[] }>(
      '/api/v1/admin/ai-prices',
      { model: 'gpt-test', inputPerMtokUsd: 2, outputPerMtokUsd: 8, cachedInputPerMtokUsd: 0.5 },
    )
    expect(priced.body.prices.find((p) => p.model === 'gpt-test')?.cachedInputPerMtokUsd).toBe(0.5)
    const used = { inputTokens: 1_000_000, outputTokens: 100_000, cachedTokens: 600_000 }
    setChatModelForTests({
      run: async () => {
        throw new ChatRunFailed('boom', { ...used, model: 'gpt-test', provider: 'openai' })
      },
    })
    const t = await newThread(owner)
    const f = await ask(owner, t, 'napa')
    expect(f.events.at(-1)).toMatchObject({ type: 'error', code: 'AI_ERROR' })
    const [row] = await sql()<{ purpose: string; input_tokens: number; cached_tokens: number; cost: string }[]>`
      select purpose, input_tokens, cached_tokens, est_cost_usd as cost from ai_usage_log where model = 'gpt-test'`
    expect(row).toMatchObject({ purpose: 'chat', input_tokens: 1_000_000, cached_tokens: 600_000 })
    expect(Number(row?.cost)).toBeCloseTo(0.4 * 2 + 0.6 * 0.5 + 0.1 * 8, 5)
    // a price saved without a cached price charges cached input like any input
    const plain = await admin.put<{ prices: { model: string; cachedInputPerMtokUsd: number | null }[] }>(
      '/api/v1/admin/ai-prices',
      { model: 'gpt-plain', inputPerMtokUsd: 2, outputPerMtokUsd: 8 },
    )
    expect(plain.body.prices.find((p) => p.model === 'gpt-plain')?.cachedInputPerMtokUsd).toBeNull()
  })

  test('quota: each question takes one AI question; at the limit the API refuses; model failure refunds', async () => {
    const before = (await owner.get<UsageDto>('/api/v1/family/usage')).body.aiQuestions
    const t = await newThread(owner)
    await ask(owner, t, 'napa')
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiQuestions).toBe(before + 1)

    const failing: ChatModel = { run: async () => Promise.reject(new Error('boom')) }
    setChatModelForTests(failing)
    const f = await ask(owner, t, 'napa again')
    expect(f.events.at(-1)).toMatchObject({ type: 'error', code: 'AI_ERROR' })
    expect((await owner.get<UsageDto>('/api/v1/family/usage')).body.aiQuestions).toBe(before + 1)
    setChatModelForTests(null)

    await seed('quota_almost_full')
    const usage = (await owner.get<UsageDto>('/api/v1/family/usage')).body
    expect(usage.aiQuestions).toBe(usage.aiQuestionsLimit - 1)
    expect((await ask(owner, t, 'napa')).status).toBe(200)
    const blocked = await ask(owner, t, 'napa')
    expect(blocked.status).toBe(429)
    expect(errCode({ status: 429, body: blocked.body, headers: new Headers() })).toBe('AI_QUESTION_LIMIT')
  })
})
