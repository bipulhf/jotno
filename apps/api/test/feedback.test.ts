import { beforeEach, describe, expect, test } from 'bun:test'
import type { AdminBugReportDto } from '@jotno/shared/types/feedback'
import { Client, errCode, loginAs, resetAll, seed } from './helpers'

const TEAM = 'no-reply@jotno.example' // MAIL_FROM in the test stack; CONTACT_TO is unset
const inbox = async () =>
  (
    await new Client().get<{ emails: { text: string; subject?: string }[] }>(
      `/api/__test/emails?to=${encodeURIComponent(TEAM)}`,
    )
  ).body.emails

const report = (message: string, error: string | null = null) => ({
  message,
  context: {
    path: '/app/records/123',
    viewport: '360x800',
    locale: 'bn',
    theme: 'dark',
    online: true,
    standalone: true,
    error,
  },
})

let owner: Client
let admin: Client

beforeEach(async () => {
  await resetAll()
  await seed('family_basic')
  await seed('platform_admin')
  owner = await loginAs('01711000001')
  admin = await loginAs('01999000000')
})

describe('bug reports', () => {
  test('a signed-in person reports a problem; the admin inbox lists it with the screen and device', async () => {
    const before = (await inbox()).length
    const r = await owner.post<{ id: string }>(
      '/api/v1/feedback/bugs',
      report('ছবি আপলোড করলে অ্যাপ আটকে যায়', 'INTERNAL'),
    )
    expect(r.status).toBe(201)

    const mails = await inbox()
    expect(mails.length).toBe(before + 1)
    expect(mails.some((m) => m.text.includes('আটকে যায়') && m.text.includes('/app/records/123'))).toBe(true)

    const list = await admin.get<{ reports: AdminBugReportDto[] }>('/api/v1/admin/bug-reports')
    expect(list.status).toBe(200)
    expect(list.body.reports).toHaveLength(1)
    expect(list.body.reports[0]).toMatchObject({
      id: r.body.id,
      status: 'open',
      message: 'ছবি আপলোড করলে অ্যাপ আটকে যায়',
      user: { name: 'Bipul Hasan' },
      context: { path: '/app/records/123', viewport: '360x800', locale: 'bn', error: 'INTERNAL', standalone: true },
    })
  })

  test('marking a report fixed moves it out of the open list, and it can be reopened', async () => {
    const { body } = await owner.post<{ id: string }>('/api/v1/feedback/bugs', report('The save button does nothing'))
    expect((await admin.put(`/api/v1/admin/bug-reports/${body.id}`, { status: 'fixed' })).status).toBe(200)
    const open = await admin.get<{ reports: AdminBugReportDto[] }>('/api/v1/admin/bug-reports?status=open')
    expect(open.body.reports).toHaveLength(0)
    const fixed = await admin.get<{ reports: AdminBugReportDto[] }>('/api/v1/admin/bug-reports?status=fixed')
    expect(fixed.body.reports[0]?.fixedAt).not.toBeNull()

    await admin.put(`/api/v1/admin/bug-reports/${body.id}`, { status: 'open' })
    const again = await admin.get<{ reports: AdminBugReportDto[] }>('/api/v1/admin/bug-reports?status=all')
    expect(again.body.reports[0]).toMatchObject({ status: 'open', fixedAt: null })
  })

  test('a too-short report is rejected', async () => {
    const r = await owner.post('/api/v1/feedback/bugs', report('broken'))
    expect(r.status).toBe(400)
    expect(errCode(r)).toBe('VALIDATION_FAILED')
  })

  test('one person can send at most five reports an hour', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await owner.post('/api/v1/feedback/bugs', report(`Problem number ${i + 1} here`))).status).toBe(201)
    }
    const r = await owner.post('/api/v1/feedback/bugs', report('One report too many'))
    expect(r.status).toBe(429)
    expect(errCode(r)).toBe('RATE_LIMITED')
  })
})
