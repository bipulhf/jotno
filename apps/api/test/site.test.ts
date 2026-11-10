import { beforeEach, describe, expect, test } from 'bun:test'
import type { PublicPlanDto } from '@jotno/shared/types/site'
import { Client, errCode, resetAll } from './helpers'

const anon = () => new Client()
const TEAM = 'no-reply@jotno.example' // MAIL_FROM in the test stack; CONTACT_TO is unset
const inbox = async () =>
  (
    await anon().get<{ emails: { text: string; subject?: string }[] }>(
      `/api/__test/emails?to=${encodeURIComponent(TEAM)}`,
    )
  ).body.emails

beforeEach(async () => {
  await resetAll()
})

describe('public site', () => {
  test('pricing lists the active plans, cheapest first, without logging in', async () => {
    const r = await anon().get<{ plans: PublicPlanDto[] }>('/api/v1/site/plans')
    expect(r.status).toBe(200)
    expect(r.body.plans.length).toBeGreaterThanOrEqual(2)
    expect(r.body.plans[0]?.code).toBe('free')
    const prices = r.body.plans.map((p) => p.priceMonthBdt)
    expect([...prices].sort((a, b) => a - b)).toEqual(prices)
    expect(r.body.plans[0]?.limits.members).toBeGreaterThan(0)
  })

  test('a contact message is emailed to the team', async () => {
    const before = (await inbox()).length
    const r = await anon().post('/api/v1/site/contact', {
      name: 'Rahim Uddin',
      reply: 'rahim@example.com',
      message: 'আমার বাবার রিপোর্ট কীভাবে যোগ করব?',
    })
    expect(r.status).toBe(200)
    const mails = await inbox()
    expect(mails.length).toBe(before + 1)
    expect(mails.some((m) => m.text.includes('Rahim Uddin') && m.text.includes('রিপোর্ট'))).toBe(true)
  })

  test('the hidden bot field is accepted quietly and sends nothing', async () => {
    const before = (await inbox()).length
    const r = await anon().post('/api/v1/site/contact', {
      name: 'Bot',
      reply: 'bot@example.com',
      message: 'Buy cheap things now please',
      website: 'https://spam.example',
    })
    expect(r.status).toBe(200)
    expect((await inbox()).length).toBe(before)
  })

  test('a too-short message is rejected', async () => {
    const r = await anon().post('/api/v1/site/contact', { name: 'A', reply: '01711000001', message: 'hi' })
    expect(r.status).toBe(400)
    expect(errCode(r)).toBe('VALIDATION_FAILED')
  })

  test('one network can send at most five messages an hour', async () => {
    const body = { name: 'Karim', reply: '01811000001', message: 'Testing the contact form limit' }
    for (let i = 0; i < 5; i++) expect((await anon().post('/api/v1/site/contact', body)).status).toBe(200)
    const r = await anon().post('/api/v1/site/contact', body)
    expect(r.status).toBe(429)
    expect(errCode(r)).toBe('RATE_LIMITED')
  })
})
