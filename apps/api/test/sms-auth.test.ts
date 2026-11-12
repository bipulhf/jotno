import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { env, setEnvForTests } from '../src/config'
import { clearSinkOutbox, sinkOutbox } from '../src/services/sms'
import { Client, errCode, loginAs, resetAll, seed } from './helpers'

const original = env()
beforeAll(() => setEnvForTests({ ...original, SMS_MODE: 'sink' }))
afterAll(() => setEnvForTests(original))
beforeEach(async () => {
  await resetAll()
  clearSinkOutbox()
})

const lastCode = (phone: string) =>
  /\d{6}/.exec(
    sinkOutbox()
      .filter((m) => m.phone === phone)
      .at(-1)?.text ?? '',
  )?.[0] ?? ''

const signupBody = (over: Record<string, unknown> = {}) => ({
  name: 'Rina Akter',
  phone: '01512345678',
  password: 'rina-strong-pass',
  consentTerms: true,
  consentAi: true,
  locale: 'bn',
  ...over,
})

describe('sign-up with SMS verification', () => {
  test('first step texts a code and creates nothing; the code creates the account', async () => {
    const c = new Client()
    const first = await c.post<{ needsCode: boolean }>('/api/v1/auth/signup', signupBody())
    expect(first.status).toBe(202)
    expect(first.body.needsCode).toBe(true)
    expect(c.cookies.size).toBe(0)
    const code = lastCode('+8801512345678')
    expect(code).toHaveLength(6)

    const wrong = await c.post('/api/v1/auth/signup', signupBody({ code: code === '000000' ? '000001' : '000000' }))
    expect(errCode(wrong)).toBe('CODE_INVALID')
    expect(c.cookies.size).toBe(0)

    const done = await c.post('/api/v1/auth/signup', signupBody({ code }))
    expect(done.status).toBe(201)
    expect((await c.get('/api/v1/me')).status).toBe(200)
    // a used code cannot create a second account or be replayed
    expect(errCode(await new Client().post('/api/v1/auth/signup', signupBody({ code })))).toBe('PHONE_TAKEN')
  })

  test('five wrong tries end the code', async () => {
    const c = new Client()
    await c.post('/api/v1/auth/signup', signupBody())
    const code = lastCode('+8801512345678')
    const bad = code === '111111' ? '222222' : '111111'
    for (let i = 0; i < 5; i++) await c.post('/api/v1/auth/signup', signupBody({ code: bad }))
    expect(errCode(await c.post('/api/v1/auth/signup', signupBody({ code })))).toBe('CODE_INVALID')
  })

  test('only three codes an hour go to one phone', async () => {
    for (let i = 0; i < 3; i++) expect((await new Client().post('/api/v1/auth/signup', signupBody())).status).toBe(202)
    const fourth = await new Client().post('/api/v1/auth/signup', signupBody())
    expect(errCode(fourth)).toBe('RATE_LIMITED')
    expect(sinkOutbox()).toHaveLength(3)
  })
})

describe('forgotten password by SMS', () => {
  test('code + new password signs the person in again and ends old sessions', async () => {
    await seed('family_basic')
    const old = await loginAs('01711000001')
    const r = await new Client().post<{ sms: boolean }>('/api/v1/auth/forgot', { phone: '01711000001' })
    expect(r.body.sms).toBe(true)
    const code = lastCode('+8801711000001')
    expect(code).toHaveLength(6)
    const reset = await new Client().post('/api/v1/auth/reset-sms', {
      phone: '01711000001',
      code,
      password: 'brand-new-pass',
    })
    expect(reset.status).toBe(200)
    expect((await old.get('/api/v1/me')).status).toBe(401)
    expect((await loginAs('01711000001', 'brand-new-pass').then((c) => c.get('/api/v1/me'))).status).toBe(200)
    const again = await new Client().post('/api/v1/auth/reset-sms', {
      phone: '01711000001',
      code,
      password: 'another-new-pass',
    })
    expect(errCode(again)).toBe('CODE_INVALID')
  })

  test('an unknown phone gets the same answer and no SMS', async () => {
    const r = await new Client().post<{ sms: boolean }>('/api/v1/auth/forgot', { phone: '01899999999' })
    expect(r.status).toBe(200)
    expect(r.body.sms).toBe(true)
    expect(sinkOutbox()).toHaveLength(0)
    const reset = await new Client().post('/api/v1/auth/reset-sms', {
      phone: '01899999999',
      code: '123456',
      password: 'brand-new-pass',
    })
    expect(errCode(reset)).toBe('CODE_INVALID')
  })
})
