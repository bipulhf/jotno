import type { ActorKey, Case } from './authz-matrix'

/**
 * Platform admin routes in the authz matrix (split out of `authz-matrix.ts`, which lists the rest).
 * Everyone but a platform admin gets 403 (06 §4: "admin routes 403 for everyone else").
 */
const platformOnly = (code: number): Partial<Record<ActorKey, number>> => ({
  owner: 403,
  admin: 403,
  member: 403,
  other: 403,
  platform: code,
})

export const ADMIN_CASES: Case[] = [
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
    route: 'GET /api/v1/admin/ai-settings',
    path: () => '/api/v1/admin/ai-settings',
    expect: { owner: 403, admin: 403, member: 403, other: 403, platform: 200 },
  },
  {
    route: 'PUT /api/v1/admin/ai-settings',
    path: () => '/api/v1/admin/ai-settings',
    body: () => ({ chatModel: 'gpt-6.1-terra', chatEffort: 'low' }),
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
    route: 'GET /api/v1/admin/ai-quality',
    path: () => '/api/v1/admin/ai-quality',
    expect: platformOnly(200),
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
  {
    route: 'GET /api/v1/admin/users',
    path: () => '/api/v1/admin/users?q=17110&page=0',
    expect: platformOnly(200),
  },
  {
    route: 'GET /api/v1/admin/users/:id',
    label: 'a real account',
    path: (f) => `/api/v1/admin/users/${f.ownerUserId}`,
    expect: platformOnly(200),
  },
  {
    route: 'GET /api/v1/admin/users/:id',
    label: 'unknown id',
    path: () => '/api/v1/admin/users/00000000-0000-4000-8000-000000000000',
    expect: platformOnly(404),
  },
  {
    route: 'GET /api/v1/admin/analytics',
    path: () => '/api/v1/admin/analytics?days=30&months=6',
    expect: platformOnly(200),
  },
  {
    route: 'GET /api/v1/admin/bug-reports',
    path: () => '/api/v1/admin/bug-reports?status=all',
    expect: platformOnly(200),
  },
  {
    route: 'PUT /api/v1/admin/bug-reports/:id',
    path: () => '/api/v1/admin/bug-reports/00000000-0000-4000-8000-000000000000',
    body: () => ({ status: 'fixed' }),
    expect: platformOnly(404),
  },
]
