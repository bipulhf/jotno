/**
 * Authorization matrix (06 §4): every route × actor → expected status.
 * Add every new route here; `authz.matrix.test.ts` fails when a route is missing.
 */
export type ActorKey = 'anon' | 'owner' | 'admin' | 'member' | 'mustChange' | 'other' | 'platform'

export type Fx = {
  familyId: string
  owner: string
  nusrat: string
  abbu: string
  ammu: string
  ayaan: string
  otherMember: string
  invitationId: string
  ownerSessionOther: string
  ammuRecord: string
  abbuPrivateRecord: string
  ammuEpisode: string
  /** Upload for Ammu by the owner, read by the fake extractor → needs_review. */
  ammuDraft: string
  /** Chat thread created by the owner. */
  ownerThread: string
  fileId: string
}

export type Case = {
  route: string
  /** Extra label when a route has several cases (e.g. private record). */
  label?: string
  path: (f: Fx) => string
  body?: (f: Fx) => unknown
  rawBody?: Uint8Array
  /** Expected status per actor; unspecified actors use defaults (anon 401, mustChange 403). */
  expect: Partial<Record<ActorKey, number>>
  /** Run each actor on a fresh database (mutating routes). */
  mutates?: boolean
}

const same = (code: number): Partial<Record<ActorKey, number>> => ({
  owner: code,
  admin: code,
  member: code,
  other: code,
  platform: code,
})

export const CASES: Case[] = [
  // public auth
  {
    route: 'POST /api/v1/auth/signup',
    path: () => '/api/v1/auth/signup',
    body: () => ({ name: 'New', phone: '01612345678', password: 'long-enough-1', consentTerms: true, consentAi: true }),
    expect: { anon: 201, ...same(201), mustChange: 201 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/auth/login',
    path: () => '/api/v1/auth/login',
    body: () => ({ phone: '01711000001', password: 'test-pass-1234' }),
    expect: { anon: 200, ...same(200), mustChange: 200 },
  },
  {
    route: 'POST /api/v1/auth/forgot',
    path: () => '/api/v1/auth/forgot',
    body: () => ({ phone: '01711000001' }),
    expect: { anon: 200, ...same(200), mustChange: 200 },
  },
  {
    route: 'GET /api/v1/auth/reset/:token',
    path: () => '/api/v1/auth/reset/not-a-real-token-xyz',
    expect: { anon: 400, ...same(400), mustChange: 400 },
  },
  {
    route: 'POST /api/v1/auth/reset',
    path: () => '/api/v1/auth/reset',
    body: () => ({ token: 'not-a-real-token-xyz', password: 'long-enough-1' }),
    expect: { anon: 400, ...same(400), mustChange: 400 },
  },
  {
    route: 'POST /api/v1/auth/verify-email',
    path: () => '/api/v1/auth/verify-email',
    body: () => ({ token: 'not-a-real-token-xyz' }),
    expect: { anon: 400, ...same(400), mustChange: 400 },
  },
  {
    route: 'POST /api/v1/auth/logout',
    path: () => '/api/v1/auth/logout',
    expect: { ...same(200), mustChange: 200 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/auth/change-password',
    path: () => '/api/v1/auth/change-password',
    body: () => ({ currentPassword: 'wrong-pass-x', newPassword: 'long-enough-2' }),
    expect: { ...same(400), mustChange: 400 },
  },
  // me
  { route: 'GET /api/v1/me', path: () => '/api/v1/me', expect: { ...same(200), mustChange: 200 } },
  { route: 'PATCH /api/v1/me', path: () => '/api/v1/me', body: () => ({ theme: 'dark' }), expect: same(200) },
  {
    route: 'POST /api/v1/me/email',
    path: () => '/api/v1/me/email',
    body: () => ({ email: 'matrix@example.com' }),
    expect: same(200),
    mutates: true,
  },
  { route: 'POST /api/v1/me/notice/dismiss', path: () => '/api/v1/me/notice/dismiss', expect: same(200) },
  { route: 'GET /api/v1/me/sessions', path: () => '/api/v1/me/sessions', expect: same(200) },
  {
    route: 'DELETE /api/v1/me/sessions/:id',
    path: (f) => `/api/v1/me/sessions/${f.ownerSessionOther}`,
    expect: { owner: 200, admin: 404, member: 404, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/me/sessions/revoke-others',
    path: () => '/api/v1/me/sessions/revoke-others',
    expect: same(200),
    mutates: true,
  },
  // family
  { route: 'GET /api/v1/family', path: () => '/api/v1/family', expect: same(200) },
  {
    route: 'PATCH /api/v1/family',
    path: () => '/api/v1/family',
    body: () => ({ name: 'Renamed' }),
    expect: { owner: 200, admin: 200, member: 403, other: 200, platform: 200 },
  },
  {
    route: 'POST /api/v1/family/transfer',
    path: () => '/api/v1/family/transfer',
    body: (f) => ({ memberId: f.nusrat }),
    expect: { owner: 200, admin: 403, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/family/invitations',
    path: () => '/api/v1/family/invitations',
    expect: { owner: 200, admin: 200, member: 403, other: 200, platform: 200 },
  },
  // members
  {
    route: 'POST /api/v1/members',
    path: () => '/api/v1/members',
    body: () => ({ kind: 'profile', name: 'Matrix', relation: 'other' }),
    expect: { owner: 201, admin: 201, member: 403, other: 201, platform: 201 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/members/:id',
    path: (f) => `/api/v1/members/${f.ammu}`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'PATCH /api/v1/members/:id',
    path: (f) => `/api/v1/members/${f.ammu}`,
    body: () => ({ bloodGroup: 'O+' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/members/:id/upgrade',
    path: (f) => `/api/v1/members/${f.ayaan}/upgrade`,
    body: () => ({ phone: '01755555555' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/members/:id/role',
    path: (f) => `/api/v1/members/${f.abbu}/role`,
    body: () => ({ role: 'admin' }),
    expect: { owner: 200, admin: 403, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/members/:id/reset-password',
    path: (f) => `/api/v1/members/${f.abbu}/reset-password`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'PUT /api/v1/members/:id/photo',
    path: (f) => `/api/v1/members/${f.ammu}/photo`,
    rawBody: new Uint8Array([0x3c, 0x68]),
    expect: { owner: 400, admin: 400, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'DELETE /api/v1/members/:id/photo',
    path: (f) => `/api/v1/members/${f.ammu}/photo`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/members/:id/photo',
    path: (f) => `/api/v1/members/${f.ammu}/photo`,
    expect: { owner: 404, admin: 404, member: 404, other: 404, platform: 404 },
  },
  // invitations (the invitation is addressed to the solo user, not to any matrix actor)
  { route: 'GET /api/v1/invitations', path: () => '/api/v1/invitations', expect: same(200) },
  {
    route: 'POST /api/v1/invitations/:id/accept',
    path: (f) => `/api/v1/invitations/${f.invitationId}/accept`,
    expect: same(404),
  },
  {
    route: 'POST /api/v1/invitations/:id/decline',
    path: (f) => `/api/v1/invitations/${f.invitationId}/decline`,
    expect: same(404),
  },
  {
    route: 'DELETE /api/v1/invitations/:id',
    path: (f) => `/api/v1/invitations/${f.invitationId}`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  // records
  { route: 'GET /api/v1/records', path: () => '/api/v1/records', expect: same(200) },
  {
    route: 'POST /api/v1/records/manual',
    path: () => '/api/v1/records/manual',
    body: (f) => ({ memberId: f.ammu, type: 'other', recordDate: '2026-11-01' }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/records/pharmacy',
    path: () => '/api/v1/records/pharmacy',
    body: (f) => ({ memberId: f.ammu, recordDate: '2026-11-01', medicines: [{ name: 'Napa' }] }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/records/vaccination',
    path: () => '/api/v1/records/vaccination',
    body: (f) => ({ memberId: f.ayaan, vaccineName: 'BCG', givenOn: '2026-07-10' }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/records/:id',
    path: (f) => `/api/v1/records/${f.ammuRecord}`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/records/:id',
    label: 'private',
    path: (f) => `/api/v1/records/${f.abbuPrivateRecord}`,
    expect: { owner: 404, admin: 404, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'PATCH /api/v1/records/:id',
    path: (f) => `/api/v1/records/${f.ammuRecord}`,
    body: () => ({ title: 'Renamed' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'PATCH /api/v1/records/:id',
    label: 'private',
    path: (f) => `/api/v1/records/${f.abbuPrivateRecord}`,
    body: () => ({ title: 'Renamed' }),
    expect: { owner: 404, admin: 404, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'DELETE /api/v1/records/:id',
    path: (f) => `/api/v1/records/${f.ammuRecord}`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'DELETE /api/v1/records/:id',
    label: 'private',
    path: (f) => `/api/v1/records/${f.abbuPrivateRecord}`,
    expect: { owner: 404, admin: 404, member: 200, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/uploads/init',
    path: () => '/api/v1/uploads/init',
    body: (f) => ({ memberId: f.ammu, grouping: 'one', files: [{ name: 'a.jpg', size: 100, mime: 'image/jpeg' }] }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/uploads/complete',
    path: () => '/api/v1/uploads/complete',
    body: () => ({ recordIds: ['00000000-0000-4000-8000-000000000000'] }),
    expect: same(404),
  },
  {
    route: 'GET /api/v1/files/:id/url',
    path: (f) => `/api/v1/files/${f.fileId}/url`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/files/:id/raw',
    path: (f) => `/api/v1/files/${f.fileId}/raw?variant=thumb`,
    expect: { owner: 302, admin: 302, member: 302, other: 404, platform: 404 },
  },
  { route: 'GET /api/v1/drugs', path: () => '/api/v1/drugs?q=napa', expect: same(200) },
  { route: 'GET /api/v1/review/inbox', path: () => '/api/v1/review/inbox', expect: same(200) },
  // search & chat (threads are private to their user)
  { route: 'GET /api/v1/search', path: () => '/api/v1/search?q=napa', expect: same(200) },
  { route: 'GET /api/v1/chat/threads', path: () => '/api/v1/chat/threads', expect: same(200) },
  { route: 'POST /api/v1/chat/threads', path: () => '/api/v1/chat/threads', expect: same(201), mutates: true },
  {
    route: 'GET /api/v1/chat/threads/:id',
    path: (f) => `/api/v1/chat/threads/${f.ownerThread}`,
    expect: { owner: 200, admin: 404, member: 404, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/chat/threads/:id/messages',
    path: (f) => `/api/v1/chat/threads/${f.ownerThread}/messages`,
    body: () => ({ text: 'napa' }),
    expect: { owner: 200, admin: 404, member: 404, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'DELETE /api/v1/chat/threads/:id',
    path: (f) => `/api/v1/chat/threads/${f.ownerThread}`,
    expect: { owner: 200, admin: 404, member: 404, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/chat/lab-series',
    path: (f) => `/api/v1/chat/lab-series?member=${f.ammu}&test=hba1c`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  // health tracking (members of the same family may read; editing follows record rules)
  {
    route: 'GET /api/v1/members/:id/medicines',
    path: (f) => `/api/v1/members/${f.ammu}/medicines`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/medicines/:id/stop',
    path: () => '/api/v1/medicines/00000000-0000-4000-8000-000000000000/stop',
    expect: { owner: 404, admin: 404, member: 404, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/members/:id/tests',
    path: (f) => `/api/v1/members/${f.ammu}/tests`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/members/:id/tests/series',
    path: (f) => `/api/v1/members/${f.ammu}/tests/series?key=hba1c`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/members/:id/vaccines',
    path: (f) => `/api/v1/members/${f.ayaan}/vaccines`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'PUT /api/v1/members/:id/epi',
    path: (f) => `/api/v1/members/${f.ayaan}/epi`,
    body: () => ({ on: true }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/members/:id/vaccines/given',
    path: (f) => `/api/v1/members/${f.ayaan}/vaccines/given`,
    body: () => ({ scheduleItemId: '00000000-0000-4000-8000-000000000000', givenOn: '2026-11-01' }),
    expect: { owner: 404, admin: 404, member: 403, other: 404, platform: 404 },
  },
  { route: 'GET /api/v1/spending', path: () => '/api/v1/spending', expect: same(200) },
  { route: 'GET /api/v1/directory/:kind', path: () => '/api/v1/directory/doctors', expect: same(200) },
  {
    route: 'PATCH /api/v1/directory/:kind/:id',
    path: () => '/api/v1/directory/doctors/00000000-0000-4000-8000-000000000000',
    body: () => ({ specialty: 'Medicine' }),
    expect: { owner: 404, admin: 404, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/directory/:kind/merge',
    path: () => '/api/v1/directory/doctors/merge',
    body: () => ({
      keepId: '00000000-0000-4000-8000-000000000000',
      mergeIds: ['00000000-0000-4000-8000-000000000001'],
    }),
    expect: { owner: 404, admin: 404, member: 403, other: 404, platform: 404 },
  },
  { route: 'GET /api/v1/home/coming-up', path: () => '/api/v1/home/coming-up', expect: same(200) },
  // reminders & push
  { route: 'GET /api/v1/reminders', path: () => '/api/v1/reminders', expect: same(200) },
  {
    route: 'POST /api/v1/reminders/from-record/:id',
    path: (f) => `/api/v1/reminders/from-record/${f.ammuRecord}`,
    body: () => ({ prescriptionItemIds: [] }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/reminders/vaccine',
    path: () => '/api/v1/reminders/vaccine',
    body: (f) => ({ memberId: f.ayaan, scheduleItemId: '00000000-0000-4000-8000-000000000000' }),
    expect: { owner: 404, admin: 404, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/reminders',
    path: () => '/api/v1/reminders',
    body: (f) => ({
      memberId: f.ammu,
      title: 'Walk',
      schedule: { type: 'repeat', every: 'day', time: '07:00', start: '2026-11-10', end: null },
    }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'PATCH /api/v1/reminders/:id',
    path: () => '/api/v1/reminders/00000000-0000-4000-8000-000000000000',
    body: () => ({ active: false }),
    expect: { owner: 404, admin: 404, member: 404, other: 404, platform: 404 },
  },
  {
    route: 'DELETE /api/v1/reminders/:id',
    path: () => '/api/v1/reminders/00000000-0000-4000-8000-000000000000',
    expect: { owner: 404, admin: 404, member: 404, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/reminders/:id/snooze',
    path: () => '/api/v1/reminders/00000000-0000-4000-8000-000000000000/snooze',
    expect: { owner: 404, admin: 404, member: 404, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/reminders/snooze-by-token',
    path: () => '/api/v1/reminders/snooze-by-token',
    body: () => ({ token: 'not-a-token' }),
    expect: { anon: 404, owner: 404, admin: 404, member: 404, mustChange: 404, other: 404, platform: 404 },
  },
  {
    route: 'PUT /api/v1/family/reminder-slots',
    path: () => '/api/v1/family/reminder-slots',
    body: () => ({ morning: '08:00', noon: '14:00', evening: '18:00', night: '21:00' }),
    expect: { owner: 200, admin: 200, member: 403, other: 200, platform: 200 },
    mutates: true,
  },
  { route: 'GET /api/v1/push/key', path: () => '/api/v1/push/key', expect: same(200) },
  {
    route: 'POST /api/v1/push/subscribe',
    path: () => '/api/v1/push/subscribe',
    body: () => ({ endpoint: `https://push.example/${crypto.randomUUID()}`, keys: { p256dh: 'x', auth: 'y' } }),
    expect: same(200),
    mutates: true,
  },
  {
    route: 'POST /api/v1/push/unsubscribe',
    path: () => '/api/v1/push/unsubscribe',
    body: () => ({ endpoint: 'https://push.example/none' }),
    expect: same(200),
  },
  { route: 'POST /api/v1/push/test', path: () => '/api/v1/push/test', expect: same(200), mutates: true },
  { route: 'GET /api/v1/me/notifications', path: () => '/api/v1/me/notifications', expect: same(200) },
  {
    route: 'PUT /api/v1/me/notifications',
    path: () => '/api/v1/me/notifications',
    body: () => ({ medicine: true, follow_up: true, vaccine: true, custom: true, ready_to_check: true, plan: true }),
    expect: same(200),
    mutates: true,
  },
  {
    route: 'PUT /api/v1/me/sessions/current/app-lock',
    path: () => '/api/v1/me/sessions/current/app-lock',
    body: () => ({ enabled: true }),
    expect: same(200),
  },
  // plans, lifecycle, exports, platform admin (phase 8)
  { route: 'GET /api/v1/plan', path: () => '/api/v1/plan', expect: same(200) },
  {
    route: 'POST /api/v1/plan/payments',
    path: () => '/api/v1/plan/payments',
    body: () => ({
      planCode: 'plus',
      period: 'month',
      trxId: 'ABC1234567',
      senderPhone: '01711000001',
      amountBdt: 149,
    }),
    expect: { owner: 201, admin: 201, member: 403, other: 201, platform: 201 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/family/leave',
    path: () => '/api/v1/family/leave',
    expect: { owner: 409, admin: 200, member: 200, other: 409, platform: 409 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/family/delete',
    path: () => '/api/v1/family/delete',
    body: () => ({ confirm: 'not the name' }),
    expect: { owner: 400, admin: 403, member: 403, other: 400, platform: 400 },
  },
  {
    route: 'POST /api/v1/members/:id/remove',
    path: (f) => `/api/v1/members/${f.ayaan}/remove`,
    body: () => ({ confirm: 'Ayaan' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/me/delete',
    path: () => '/api/v1/me/delete',
    body: () => ({ confirm: 'nope' }),
    expect: same(400),
  },
  { route: 'GET /api/v1/exports', path: () => '/api/v1/exports', expect: same(200) },
  {
    route: 'POST /api/v1/exports',
    path: () => '/api/v1/exports',
    body: () => ({ scope: 'self' }),
    expect: same(201),
    mutates: true,
  },
  {
    route: 'GET /api/v1/exports/:id/download',
    path: () => '/api/v1/exports/00000000-0000-4000-8000-000000000000/download',
    expect: same(404),
  },
  {
    route: 'GET /api/v1/admin/dashboard',
    path: () => '/api/v1/admin/dashboard',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'GET /api/v1/admin/families',
    path: () => '/api/v1/admin/families',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'GET /api/v1/admin/families/:id',
    path: (f) => `/api/v1/admin/families/${f.familyId}`,
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'PUT /api/v1/admin/families/:id/plan',
    path: (f) => `/api/v1/admin/families/${f.familyId}/plan`,
    body: () => ({ planCode: 'plus', expiresAt: '2027-01-01T00:00:00+06:00' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
    mutates: true,
  },
  {
    route: 'PUT /api/v1/admin/families/:id/disabled',
    path: (f) => `/api/v1/admin/families/${f.familyId}/disabled`,
    body: () => ({ disabled: false }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/admin/families/:id/users/:userId/reset-password',
    path: (f) => `/api/v1/admin/families/${f.familyId}/users/00000000-0000-4000-8000-000000000000/reset-password`,
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'GET /api/v1/admin/payments',
    path: () => '/api/v1/admin/payments',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'POST /api/v1/admin/payments/:id/approve',
    path: () => '/api/v1/admin/payments/00000000-0000-4000-8000-000000000000/approve',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'POST /api/v1/admin/payments/:id/reject',
    path: () => '/api/v1/admin/payments/00000000-0000-4000-8000-000000000000/reject',
    body: () => ({ reason: 'TrxID not found' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'GET /api/v1/admin/plans',
    path: () => '/api/v1/admin/plans',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'PUT /api/v1/admin/plans/:code',
    path: () => '/api/v1/admin/plans/plus',
    body: () => ({
      nameEn: 'Jotno Plus',
      nameBn: 'যত্ন প্লাস',
      limits: { members: 15, ai_uploads_month: 200, ai_questions_month: 300, storage_mb: 10240 },
      priceMonth: 149,
      priceYear: 1490,
      active: true,
    }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
    mutates: true,
  },
  {
    route: 'PUT /api/v1/admin/settings',
    path: () => '/api/v1/admin/settings',
    body: () => ({ bkashNumber: '01700000000', graceDays: 3, supportContact: 'support@jotno.example' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/admin/drugs',
    path: () => '/api/v1/admin/drugs',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'POST /api/v1/admin/drugs',
    path: () => '/api/v1/admin/drugs',
    body: () => ({
      brandName: 'Testol',
      genericName: 'Testolamine',
      strength: '10 mg',
      form: 'tablet',
      manufacturer: null,
      aliases: [],
      verified: false,
    }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 201 },
    mutates: true,
  },
  {
    route: 'PUT /api/v1/admin/drugs/:id',
    path: () => '/api/v1/admin/drugs/00000000-0000-4000-8000-000000000000',
    body: () => ({
      brandName: 'Testol',
      genericName: 'Testolamine',
      strength: null,
      form: null,
      manufacturer: null,
      aliases: [],
      verified: true,
    }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'POST /api/v1/admin/drugs/merge',
    path: () => '/api/v1/admin/drugs/merge',
    body: () => ({ keepId: '00000000-0000-4000-8000-000000000000', dropId: '00000000-0000-4000-8000-000000000001' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'POST /api/v1/admin/drugs/import/preview',
    path: () => '/api/v1/admin/drugs/import/preview',
    body: () => ({ csv: 'brand_name,generic_name\nTestol,Testolamine' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'POST /api/v1/admin/drugs/import/commit',
    path: () => '/api/v1/admin/drugs/import/commit',
    body: () => ({ csv: 'brand_name,generic_name\nTestol,Testolamine' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/admin/lab-tests',
    path: () => '/api/v1/admin/lab-tests',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'PUT /api/v1/admin/lab-tests/:id',
    path: () => '/api/v1/admin/lab-tests/00000000-0000-4000-8000-000000000000',
    body: () => ({ nameEn: 'X', nameBn: 'X', aliases: [] }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'POST /api/v1/admin/lab-tests/map',
    path: () => '/api/v1/admin/lab-tests/map',
    body: () => ({ rawName: 'S. Ferritin', testId: '00000000-0000-4000-8000-000000000000' }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'POST /api/v1/admin/lab-tests/refresh-unmapped',
    path: () => '/api/v1/admin/lab-tests/refresh-unmapped',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 202 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/admin/vaccines',
    path: () => '/api/v1/admin/vaccines',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'PUT /api/v1/admin/vaccines/:id',
    path: () => '/api/v1/admin/vaccines/00000000-0000-4000-8000-000000000000',
    body: () => ({ labelEn: 'X', labelBn: 'X', dueAgeDays: 1, notes: null }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  {
    route: 'GET /api/v1/admin/ai-usage',
    path: () => '/api/v1/admin/ai-usage',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'PUT /api/v1/admin/ai-prices',
    path: () => '/api/v1/admin/ai-prices',
    body: () => ({ model: 'claude-sonnet-5-5', inputPerMtokUsd: 3, outputPerMtokUsd: 15 }),
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/admin/jobs',
    path: () => '/api/v1/admin/jobs',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'POST /api/v1/admin/jobs/:id/retry',
    path: () => '/api/v1/admin/jobs/00000000-0000-4000-8000-000000000000/retry',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 404 },
  },
  // sharing & emergency (01 §9–10)
  {
    route: 'GET /api/v1/members/:id/shares',
    path: (f) => `/api/v1/members/${f.ammu}/shares`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/shares',
    path: () => '/api/v1/shares',
    body: (f) => ({ memberId: f.ammu, recordIds: [f.ammuRecord], includeSummary: false, expiresIn: '24h' }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/shares/:id/revoke',
    path: () => '/api/v1/shares/00000000-0000-4000-8000-000000000000/revoke',
    expect: same(404),
  },
  { route: 'GET /api/v1/emergency/cards', path: () => '/api/v1/emergency/cards', expect: same(200) },
  {
    route: 'GET /api/v1/members/:id/emergency',
    path: (f) => `/api/v1/members/${f.ammu}/emergency`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'PATCH /api/v1/members/:id/emergency',
    path: (f) => `/api/v1/members/${f.ammu}/emergency`,
    body: () => ({ note: 'Has pacemaker' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'PUT /api/v1/members/:id/emergency/public',
    path: (f) => `/api/v1/members/${f.ammu}/emergency/public`,
    body: () => ({ enabled: true }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/members/:id/emergency/rotate',
    path: (f) => `/api/v1/members/${f.ammu}/emergency/rotate`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'GET /api/v1/public/shares/:token',
    path: () => '/api/v1/public/shares/not-a-real-token-at-all',
    expect: { anon: 200, mustChange: 200, ...same(200) },
  },
  {
    route: 'GET /api/v1/public/shares/:token/files/:fileId',
    path: (f) => `/api/v1/public/shares/not-a-real-token-at-all/files/${f.fileId}`,
    expect: { anon: 404, mustChange: 404, ...same(404) },
  },
  {
    route: 'GET /api/v1/public/emergency/:token',
    path: () => '/api/v1/public/emergency/not-a-real-token-at-all',
    expect: { anon: 404, mustChange: 404, ...same(404) },
  },
  {
    route: 'GET /api/v1/public/emergency/:token/photo',
    path: () => '/api/v1/public/emergency/not-a-real-token-at-all/photo',
    expect: { anon: 404, mustChange: 404, ...same(404) },
  },
  // public website
  {
    route: 'GET /api/v1/site/plans',
    path: () => '/api/v1/site/plans',
    expect: { anon: 200, mustChange: 200, ...same(200) },
  },
  {
    route: 'POST /api/v1/site/contact',
    // the honeypot field keeps the matrix from sending mail or tripping the per-IP limit
    path: () => '/api/v1/site/contact',
    body: () => ({ name: 'Rahim', reply: 'rahim@example.com', message: 'Hello from the matrix test', website: 'bot' }),
    expect: { anon: 200, mustChange: 200, ...same(200) },
  },
  // review (drafts: family admins and the record's own member act on them)
  {
    route: 'GET /api/v1/review/:id',
    path: (f) => `/api/v1/review/${f.ammuDraft}`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'POST /api/v1/review/:id/confirm',
    path: (f) => `/api/v1/review/${f.ammuDraft}/confirm`,
    body: () => ({ type: 'other', recordDate: '2026-11-01' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/review/:id/file-only',
    path: (f) => `/api/v1/review/${f.ammuDraft}/file-only`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/review/:id/retry',
    path: (f) => `/api/v1/review/${f.ammuDraft}/retry`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  { route: 'GET /api/v1/family/usage', path: () => '/api/v1/family/usage', expect: same(200) },
  // episodes
  { route: 'GET /api/v1/episodes', path: () => '/api/v1/episodes', expect: same(200) },
  {
    route: 'POST /api/v1/episodes',
    path: () => '/api/v1/episodes',
    body: (f) => ({ memberId: f.ammu, title: 'Flu', startDate: '2026-11-01' }),
    expect: { owner: 201, admin: 201, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'GET /api/v1/episodes/:id',
    path: (f) => `/api/v1/episodes/${f.ammuEpisode}`,
    expect: { owner: 200, admin: 200, member: 200, other: 404, platform: 404 },
  },
  {
    route: 'PATCH /api/v1/episodes/:id',
    path: (f) => `/api/v1/episodes/${f.ammuEpisode}`,
    body: () => ({ title: 'Flu 2' }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'DELETE /api/v1/episodes/:id',
    path: (f) => `/api/v1/episodes/${f.ammuEpisode}`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
  {
    route: 'POST /api/v1/episodes/:id/records',
    path: (f) => `/api/v1/episodes/${f.ammuEpisode}/records`,
    body: (f) => ({ recordIds: [f.ammuRecord] }),
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
  },
  {
    route: 'DELETE /api/v1/episodes/:id/records/:recordId',
    path: (f) => `/api/v1/episodes/${f.ammuEpisode}/records/${f.ammuRecord}`,
    expect: { owner: 200, admin: 200, member: 403, other: 404, platform: 404 },
    mutates: true,
  },
]

/** Routes not under the matrix (health and test-only). */
export const EXEMPT = [/^\w+ \/api\/health/, /^\w+ \/api\/__test/]
