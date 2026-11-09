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
}

export type Case = {
  route: string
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
]

/** Routes not under the matrix (health and test-only). */
export const EXEMPT = [/^\w+ \/api\/health/, /^\w+ \/api\/__test/]
