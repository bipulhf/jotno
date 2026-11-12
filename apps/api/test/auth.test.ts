import { beforeEach, describe, expect, test } from 'bun:test'
import { Client, errCode, type FamilyBasic, loginAs, resetAll, SEED_PASSWORD, seed } from './helpers'

const MAILPIT = process.env.MAILPIT_API_URL ?? ''

async function mailbox(to: string): Promise<string[]> {
  const r = await new Client().get<{ emails: { text: string }[] }>(`/api/__test/emails?to=${encodeURIComponent(to)}`)
  return r.body.emails.map((e) => e.text)
}
async function clearMail() {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' })
}

beforeEach(async () => {
  await resetAll()
})

const signupBody = (over: Record<string, unknown> = {}) => ({
  name: 'Rina Akter',
  phone: '০১৫১২-৩৪৫৬৭৮',
  password: 'rina-strong-pass',
  consentTerms: true,
  consentAi: true,
  locale: 'bn',
  ...over,
})

describe('signup', () => {
  test('creates user, family and owner member; Bangla-digit phone normalized; session cookie set', async () => {
    const c = new Client()
    const r = await c.post('/api/v1/auth/signup', signupBody())
    expect(r.status).toBe(201)
    expect(c.cookies.get('jt_sid')).toBeTruthy()
    const me = await c.get<{ user: { phone: string; name: string }; role: string; family: { name: string } }>(
      '/api/v1/me',
    )
    expect(me.body.user.phone).toBe('+8801512345678')
    expect(me.body.role).toBe('owner')
    expect(me.body.family.name).toBe('Rina-এর পরিবার')
  })
  test('duplicate phone → 409 PHONE_TAKEN', async () => {
    await new Client().post('/api/v1/auth/signup', signupBody())
    const r = await new Client().post('/api/v1/auth/signup', signupBody({ phone: '+8801512345678' }))
    expect(r.status).toBe(409)
    expect(errCode(r)).toBe('PHONE_TAKEN')
  })
  test('consents are required; bad phone → PHONE_INVALID', async () => {
    expect((await new Client().post('/api/v1/auth/signup', signupBody({ consentAi: false }))).status).toBe(400)
    const bad = await new Client().post('/api/v1/auth/signup', signupBody({ phone: '01211111111' }))
    expect(errCode(bad)).toBe('PHONE_INVALID')
  })
  test('english family name', async () => {
    const c = new Client()
    await c.post('/api/v1/auth/signup', signupBody({ locale: 'en' }))
    const me = await c.get<{ family: { name: string } }>('/api/v1/me')
    expect(me.body.family.name).toBe("Rina's family")
  })
  test('email given at signup gets a verification email', async () => {
    await clearMail()
    const c = new Client()
    await c.post('/api/v1/auth/signup', signupBody({ email: 'rina@example.com' }))
    const mails = await mailbox('rina@example.com')
    expect(mails.length).toBe(1)
    const token = /token=([\w-]+)/.exec(mails[0] ?? '')?.[1]
    expect(token).toBeTruthy()
    expect((await new Client().post('/api/v1/auth/verify-email', { token })).status).toBe(200)
    const me = await c.get<{ user: { emailVerified: boolean } }>('/api/v1/me')
    expect(me.body.user.emailVerified).toBe(true)
  })
})

describe('login & lockout', () => {
  test('login ok; wrong password → 401; unknown phone → same error', async () => {
    await seed<FamilyBasic>('family_basic')
    expect(
      (await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: SEED_PASSWORD })).status,
    ).toBe(200)
    const wrong = await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: 'nope-nope' })
    expect(wrong.status).toBe(401)
    expect(errCode(wrong)).toBe('INVALID_CREDENTIALS')
    const unknown = await new Client().post('/api/v1/auth/login', { phone: '01799999999', password: 'nope-nope' })
    expect(errCode(unknown)).toBe('INVALID_CREDENTIALS')
  })
  test('5 failures lock the phone for 15 minutes, then unlock', async () => {
    await seed('family_basic')
    for (let i = 0; i < 4; i++) {
      const r = await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: 'wrong-pass' })
      expect(r.status).toBe(401)
    }
    const fifth = await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: 'wrong-pass' })
    expect(fifth.status).toBe(429)
    expect(errCode(fifth)).toBe('LOCKED_OUT')
    const still = await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: SEED_PASSWORD })
    expect(errCode(still)).toBe('LOCKED_OUT')
    expect(Number(still.headers.get('retry-after'))).toBeGreaterThan(800)
    await new Client().post('/api/__test/clock', { advanceMs: 15 * 60_000 + 1000 })
    expect(
      (await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: SEED_PASSWORD })).status,
    ).toBe(200)
  })
  test('wrong guesses from another network do not lock the owner out', async () => {
    await seed('family_basic')
    const stranger = { 'x-forwarded-for': '10.7.7.7' }
    for (let i = 0; i < 6; i++)
      await new Client(stranger).post('/api/v1/auth/login', { phone: '01711000001', password: 'wrong-pass' })
    const blocked = await new Client(stranger).post('/api/v1/auth/login', {
      phone: '01711000001',
      password: SEED_PASSWORD,
    })
    expect(errCode(blocked)).toBe('LOCKED_OUT')
    const owner = await new Client({ 'x-forwarded-for': '10.1.1.1' }).post('/api/v1/auth/login', {
      phone: '01711000001',
      password: SEED_PASSWORD,
    })
    expect(owner.status).toBe(200)
  })
  test('20 failures per IP block that IP', async () => {
    await seed('family_basic')
    const ip = { 'x-forwarded-for': '10.9.9.9' }
    for (let i = 0; i < 20; i++)
      await new Client(ip).post('/api/v1/auth/login', { phone: `0171100${String(1000 + i)}`, password: 'wrong-pass' })
    const r = await new Client(ip).post('/api/v1/auth/login', { phone: '01711000001', password: SEED_PASSWORD })
    expect(errCode(r)).toBe('RATE_LIMITED')
  })
  test('remember=false sets a browser-session cookie', async () => {
    await seed('family_basic')
    const c = new Client()
    const raw = await c.raw('POST', '/api/v1/auth/login', {
      phone: '01711000001',
      password: SEED_PASSWORD,
      remember: false,
    })
    const cookie = raw.headers.getSetCookie().find((x) => x.startsWith('jt_sid='))
    expect(cookie).toBeTruthy()
    expect(cookie).not.toMatch(/Max-Age/i)
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/SameSite=Lax/i)
  })
  test('logout ends the session', async () => {
    await seed('family_basic')
    const c = await loginAs('01711000001')
    expect((await c.post('/api/v1/auth/logout')).status).toBe(200)
    expect((await c.get('/api/v1/me')).status).toBe(401)
  })
})

describe('forced password change', () => {
  test('admin-created login must change password; other routes blocked', async () => {
    await seed('family_basic')
    const admin = await loginAs('01711000001')
    const add = await admin.post<{ kind: string; tempPassword: string }>('/api/v1/members', {
      kind: 'login',
      name: 'Rafi',
      relation: 'brother',
      phone: '01711000004',
    })
    expect(add.status).toBe(201)
    expect(add.body.tempPassword).toBe('01711000004')
    const rafi = new Client()
    const login = await rafi.post<{ mustChangePassword: boolean }>('/api/v1/auth/login', {
      phone: '01711000004',
      password: '01711000004',
    })
    expect(login.body.mustChangePassword).toBe(true)
    expect((await rafi.get('/api/v1/me')).status).toBe(200)
    const blocked = await rafi.get('/api/v1/family')
    expect(blocked.status).toBe(403)
    expect(errCode(blocked)).toBe('PASSWORD_CHANGE_REQUIRED')
    const same = await rafi.post('/api/v1/auth/change-password', {
      currentPassword: '01711000004',
      newPassword: '017-1100-0004',
    })
    expect(errCode(same)).toBe('PASSWORD_SAME_AS_PHONE')
    expect(
      (
        await rafi.post('/api/v1/auth/change-password', {
          currentPassword: '01711000004',
          newPassword: 'rafi-new-pass',
        })
      ).status,
    ).toBe(200)
    expect((await rafi.get('/api/v1/family')).status).toBe(200)
  })
})

describe('change password & sessions', () => {
  test('change password signs out other sessions by default', async () => {
    await seed('family_basic')
    const a = await loginAs('01711000001', SEED_PASSWORD, {
      'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile',
    })
    const b = await loginAs('01711000001', SEED_PASSWORD, {
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Safari/604.1',
    })
    const list = await a.get<{ sessions: { deviceLabel: string; current: boolean }[] }>('/api/v1/me/sessions')
    expect(list.body.sessions.map((s) => s.deviceLabel).sort()).toEqual(['Chrome on Android', 'Safari on iPhone'])
    expect(list.body.sessions[0]?.current).toBe(true)
    const wrong = await a.post('/api/v1/auth/change-password', {
      currentPassword: 'bad-bad-bad',
      newPassword: 'another-pass',
    })
    expect(errCode(wrong)).toBe('WRONG_PASSWORD')
    expect(
      (await a.post('/api/v1/auth/change-password', { currentPassword: SEED_PASSWORD, newPassword: 'another-pass' }))
        .status,
    ).toBe(200)
    expect((await a.get('/api/v1/me')).status).toBe(200)
    expect((await b.get('/api/v1/me')).status).toBe(401)
  })
  test('keep other sessions when asked', async () => {
    await seed('family_basic')
    const a = await loginAs('01711000001')
    const b = await loginAs('01711000001')
    await a.post('/api/v1/auth/change-password', {
      currentPassword: SEED_PASSWORD,
      newPassword: 'another-pass',
      signOutOthers: false,
    })
    expect((await b.get('/api/v1/me')).status).toBe(200)
  })
  test('sign out one session / all others; cannot revoke someone else’s', async () => {
    const fam = await seed<FamilyBasic>('family_basic')
    const a = await loginAs('01711000001')
    const b = await loginAs('01711000001')
    const nusrat = await loginAs('01711000002')
    const list = await a.get<{ sessions: { id: string; current: boolean }[] }>('/api/v1/me/sessions')
    const other = list.body.sessions.find((s) => !s.current)
    expect((await nusrat.delete(`/api/v1/me/sessions/${other?.id}`)).status).toBe(404)
    expect((await a.delete(`/api/v1/me/sessions/${other?.id}`)).status).toBe(200)
    expect((await b.get('/api/v1/me')).status).toBe(401)
    const c = await loginAs('01711000001')
    const r = await a.post<{ revoked: number }>('/api/v1/me/sessions/revoke-others')
    expect(r.body.revoked).toBe(1)
    expect((await c.get('/api/v1/me')).status).toBe(401)
    expect(fam.familyId).toBeTruthy()
  })
  test('preferences update', async () => {
    await seed('family_basic')
    const a = await loginAs('01711000001')
    await a.patch('/api/v1/me', { locale: 'en', theme: 'dark', textSize: 'large' })
    const me = await a.get<{ user: { locale: string; theme: string; textSize: string } }>('/api/v1/me')
    expect(me.body.user).toMatchObject({ locale: 'en', theme: 'dark', textSize: 'large' })
  })
})

describe('email & reset', () => {
  test('forgot → email link (verified email only) → reset → login; token single use; expiry', async () => {
    await clearMail()
    await seed('family_basic')
    const r = await new Client().post('/api/v1/auth/forgot', { phone: '01711000001' })
    expect(r.status).toBe(200)
    const mails = await mailbox('bipul@example.com')
    expect(mails.length).toBe(1)
    const token = /token=([\w-]+)/.exec(mails[0] ?? '')?.[1] ?? ''
    expect((await new Client().get(`/api/v1/auth/reset/${token}`)).status).toBe(200)
    expect((await new Client().post('/api/v1/auth/reset', { token, password: 'fresh-pass-99' })).status).toBe(200)
    expect(
      (await new Client().post('/api/v1/auth/login', { phone: '01711000001', password: 'fresh-pass-99' })).status,
    ).toBe(200)
    const again = await new Client().post('/api/v1/auth/reset', { token, password: 'other-pass-99' })
    expect(errCode(again)).toBe('TOKEN_INVALID')
    // expiry
    await clearMail()
    await new Client().post('/api/v1/auth/forgot', { phone: '01711000001' })
    const t2 = /token=([\w-]+)/.exec((await mailbox('bipul@example.com'))[0] ?? '')?.[1] ?? ''
    await new Client().post('/api/__test/clock', { advanceMs: 31 * 60_000 })
    expect(errCode(await new Client().get(`/api/v1/auth/reset/${t2}`))).toBe('TOKEN_EXPIRED')
  })
  test('forgot for unverified/unknown number returns ok and sends nothing', async () => {
    await clearMail()
    await seed('family_basic')
    expect((await new Client().post('/api/v1/auth/forgot', { phone: '01711000002' })).status).toBe(200)
    expect((await new Client().post('/api/v1/auth/forgot', { phone: '01799999999' })).status).toBe(200)
    const r = await fetch(`${MAILPIT}/api/v1/messages`)
    expect(((await r.json()) as { total: number }).total).toBe(0)
  })
  test('add email then verify', async () => {
    await clearMail()
    await seed('family_basic')
    const n = await loginAs('01711000002')
    expect((await n.post('/api/v1/me/email', { email: 'nusrat@example.com' })).status).toBe(400)
    const wrong = await n.post('/api/v1/me/email', { email: 'nusrat@example.com', password: 'not-my-password' })
    expect(errCode(wrong)).toBe('WRONG_PASSWORD')
    expect((await n.post('/api/v1/me/email', { email: 'nusrat@example.com', password: SEED_PASSWORD })).status).toBe(
      200,
    )
    const token = /token=([\w-]+)/.exec((await mailbox('nusrat@example.com'))[0] ?? '')?.[1] ?? ''
    await new Client().post('/api/v1/auth/verify-email', { token })
    const me = await n.get<{ user: { email: string; emailVerified: boolean } }>('/api/v1/me')
    expect(me.body.user).toMatchObject({ email: 'nusrat@example.com', emailVerified: true })
  })
})

describe('admin password reset', () => {
  test('admin resets member to phone with forced change; admin cannot reset owner; owner can reset admin', async () => {
    const fam = await seed<FamilyBasic>('family_basic')
    const abbuSession = await loginAs('01711000003')
    const nusrat = await loginAs('01711000002')
    expect((await nusrat.post(`/api/v1/members/${fam.members.abbu.memberId}/reset-password`)).status).toBe(200)
    expect((await abbuSession.get('/api/v1/me')).status).toBe(401)
    const r = await new Client().post<{ mustChangePassword: boolean }>('/api/v1/auth/login', {
      phone: '01711000003',
      password: '01711000003',
    })
    expect(r.body.mustChangePassword).toBe(true)
    expect((await nusrat.post(`/api/v1/members/${fam.members.bipul.memberId}/reset-password`)).status).toBe(403)
    const bipul = await loginAs('01711000001')
    expect((await bipul.post(`/api/v1/members/${fam.members.nusrat.memberId}/reset-password`)).status).toBe(200)
    const abbu = await loginAs('01711000003', '01711000003')
    expect((await abbu.post(`/api/v1/members/${fam.members.ammu.memberId}/reset-password`)).status).toBe(403)
  })
})
