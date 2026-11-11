import { describe, expect, test } from 'bun:test'
import { members, users } from '@jotno/db/schema/identity'
import { eq } from 'drizzle-orm'
import { db } from '../src/db'
import { type ActorKey, CASES, type Case, EXEMPT, type Fx } from './authz-matrix'
import {
  Client,
  type FamilyBasic,
  fixture,
  getApp,
  loginAs,
  ORIGIN,
  resetAll,
  runJobs,
  type SecondFamily,
  seed,
  sessionClient,
  uploadFiles,
} from './helpers'

const ACTORS: ActorKey[] = ['anon', 'owner', 'admin', 'member', 'mustChange', 'other', 'platform']

type World = { fx: Fx; clients: Record<ActorKey, Client> }

async function buildWorld(opts: { withFile?: boolean } = {}): Promise<World> {
  await resetAll()
  const fam = await seed<FamilyBasic>('family_basic')
  const second = await seed<SecondFamily>('second_family')
  const solo = await seed<{ members: { sumi: { userId: string } } }>('solo_user')
  const admin = await seed<{ userId: string }>('platform_admin')
  // a member whose password must change (Ayaan is profile-only, so add a login member)
  const owner = await sessionClient(fam.members.bipul.userId as string)
  const added = await owner.post<{ member: { id: string } }>('/api/v1/members', {
    kind: 'login',
    name: 'Rafi',
    relation: 'brother',
    phone: '01711000004',
  })
  const [rafi] = await db().select({ userId: members.userId }).from(members).where(eq(members.id, added.body.member.id))
  const inv = await owner.post<{ invitation: { id: string } }>('/api/v1/members', {
    kind: 'login',
    name: 'Sumi',
    relation: 'sister',
    phone: '01911000001',
  })
  const ownerOther = await sessionClient(fam.members.bipul.userId as string)
  const sessions = await ownerOther.get<{ sessions: { id: string; current: boolean }[] }>('/api/v1/me/sessions')
  const otherSession = sessions.body.sessions.find((s) => !s.current)?.id ?? ''
  await db()
    .update(users)
    .set({ mustChangePassword: true })
    .where(eq(users.id, rafi?.userId as string))
  const ammuRec = await owner.post<{ id: string }>('/api/v1/records/pharmacy', {
    memberId: fam.members.ammu.memberId,
    recordDate: '2026-11-01',
    medicines: [{ name: 'Napa' }],
  })
  const abbu = await sessionClient(fam.members.abbu.userId as string)
  const abbuRec = await abbu.post<{ id: string }>('/api/v1/records/pharmacy', {
    memberId: fam.members.abbu.memberId,
    recordDate: '2026-11-01',
    medicines: [{ name: 'Ace' }],
  })
  await abbu.patch(`/api/v1/records/${abbuRec.body.id}`, { visibility: 'private' })
  const ep = await owner.post<{ id: string }>('/api/v1/episodes', {
    memberId: fam.members.ammu.memberId,
    title: 'Cough',
    startDate: '2026-11-01',
  })
  await owner.post(`/api/v1/episodes/${ep.body.id}/records`, { recordIds: [ammuRec.body.id] })
  const [ammuDraft] = await uploadFiles(owner, fam.members.ammu.memberId, [
    { name: 'page-a.jpg', bytes: await fixture('page-a.jpg'), mime: 'image/jpeg' },
  ])
  await runJobs()
  let fileId = '00000000-0000-4000-8000-000000000000'
  if (opts.withFile) {
    const [rid] = await uploadFiles(owner, fam.members.bipul.memberId, [
      { name: 'page-a.jpg', bytes: await fixture('page-a.jpg'), mime: 'image/jpeg' },
    ])
    await runJobs()
    fileId =
      (await owner.get<{ files: { id: string }[] }>(`/api/v1/records/${rid}?draft=1`)).body.files[0]?.id ?? fileId
  }
  void solo
  // a reminder the assistant prepared for the owner, still waiting for confirmation
  const actionThread = (await owner.post<{ id: string }>('/api/v1/chat/threads')).body.id
  await owner.post(`/api/v1/chat/threads/${actionThread}/messages`, { text: 'Remind Ammu about her night medicine' })
  const detail = await owner.get<{ messages: { id: string; role: string; actions: { id: string }[] }[] }>(
    `/api/v1/chat/threads/${actionThread}`,
  )
  const ownerAction = detail.body.messages.flatMap((m) => m.actions)[0]?.id
  if (!ownerAction) throw new Error('fixture: no prepared action')
  const ownerAnswer = detail.body.messages.find((m) => m.role === 'assistant')?.id
  if (!ownerAnswer) throw new Error('fixture: no answer')
  return {
    fx: {
      familyId: fam.familyId,
      owner: fam.members.bipul.memberId,
      nusrat: fam.members.nusrat.memberId,
      abbu: fam.members.abbu.memberId,
      ammu: fam.members.ammu.memberId,
      ayaan: fam.members.ayaan.memberId,
      otherMember: second.members.mitu.memberId,
      invitationId: inv.body.invitation.id,
      ownerSessionOther: otherSession,
      ammuRecord: ammuRec.body.id,
      abbuPrivateRecord: abbuRec.body.id,
      ammuEpisode: ep.body.id,
      ammuDraft: ammuDraft as string,
      ownerThread: (await owner.post<{ id: string }>('/api/v1/chat/threads')).body.id,
      ownerAction,
      answerThread: actionThread,
      ownerAnswer,
      fileId,
      ownerUserId: fam.members.bipul.userId as string,
    },
    clients: {
      anon: new Client(),
      owner,
      admin: await sessionClient(fam.members.nusrat.userId as string),
      member: await sessionClient(fam.members.abbu.userId as string),
      mustChange: await sessionClient(rafi?.userId as string),
      other: await sessionClient(second.members.karim.userId as string),
      platform: await sessionClient(admin.userId),
    },
  }
}

function expected(c: Case, actor: ActorKey): number {
  const e = c.expect[actor]
  if (e !== undefined) return e
  if (actor === 'anon') return 401
  if (actor === 'mustChange') return 403
  throw new Error(`no expectation for ${c.route} × ${actor}`)
}

async function call(base: Client, c: Case, fx: Fx): Promise<number> {
  // Isolated copy: a response's Set-Cookie (e.g. login) must not leak into the actor's next call.
  const client = new Client()
  client.cookies = new Map(base.cookies)
  const [method] = c.route.split(' ') as [string]
  const path = c.path(fx)
  if (c.rawBody) {
    const res = await getApp().fetch(
      new Request(`http://localhost${path}`, {
        method,
        body: new Blob([c.rawBody as BlobPart]),
        headers: {
          cookie: [...client.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
          'x-jotno': '1',
          origin: ORIGIN,
          'content-type': 'application/octet-stream',
        },
      }),
    )
    return res.status
  }
  const r = await client.req(method, path, method === 'GET' ? undefined : (c.body?.(fx) ?? {}))
  return r.status
}

describe('authorization matrix', () => {
  test('every route is in the matrix', () => {
    const routes = new Set(
      getApp()
        .routes.filter((r) => r.method !== 'ALL')
        .map((r) => `${r.method} ${r.path}`),
    )
    const covered = new Set(CASES.map((c) => c.route))
    const missing = [...routes].filter((r) => !covered.has(r) && !EXEMPT.some((re) => re.test(r)))
    expect(missing).toEqual([])
    const stale = [...covered].filter((r) => !routes.has(r))
    expect(stale).toEqual([])
  })

  test('read-only cases (shared world)', async () => {
    const world = await buildWorld({ withFile: true })
    const failures: string[] = []
    for (const c of CASES.filter((x) => !x.mutates)) {
      for (const actor of ACTORS) {
        const status = await call(world.clients[actor], c, world.fx)
        const want = expected(c, actor)
        if (status !== want)
          failures.push(`${c.route}${c.label ? ` [${c.label}]` : ''} × ${actor}: got ${status}, want ${want}`)
      }
    }
    expect(failures).toEqual([])
  }, 120_000)

  test('mutating cases (fresh world per actor)', async () => {
    const failures: string[] = []
    for (const c of CASES.filter((x) => x.mutates)) {
      for (const actor of ACTORS) {
        const world = await buildWorld()
        const status = await call(world.clients[actor], c, world.fx)
        const want = expected(c, actor)
        if (status !== want)
          failures.push(`${c.route}${c.label ? ` [${c.label}]` : ''} × ${actor}: got ${status}, want ${want}`)
      }
    }
    expect(failures).toEqual([])
  }, 600_000)

  test('platform admin and other family cannot read this family by id', async () => {
    const world = await buildWorld()
    for (const actor of ['other', 'platform'] as const) {
      expect((await world.clients[actor].get(`/api/v1/members/${world.fx.ammu}`)).status).toBe(404)
    }
    void loginAs
  })
})
