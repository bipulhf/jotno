import { describe, expect, test } from 'bun:test'
import type { Actor } from './actor'
import { canManageRecordsOf, canSetPrivate } from './records'

const actor = (role: Actor['role'], memberId = 'me'): Actor => ({
  userId: 'u',
  familyId: 'f',
  memberId,
  role,
  isPlatformAdmin: false,
  locale: 'bn',
  mustChangePassword: false,
  disabled: false,
})

describe('record permissions', () => {
  const own = { id: 'me', familyId: 'f', userId: 'u', role: 'member' }
  const other = { id: 'x', familyId: 'f', userId: 'u2', role: 'member' }
  const profile = { id: 'p', familyId: 'f', userId: null, role: 'profile' }
  const foreign = { id: 'z', familyId: 'g', userId: null, role: 'profile' }
  test('members manage only their own records', () => {
    expect(canManageRecordsOf(actor('member'), own)).toBe(true)
    expect(canManageRecordsOf(actor('member'), other)).toBe(false)
    expect(canManageRecordsOf(actor('member'), profile)).toBe(false)
  })
  test('admins/owner manage everyone in the family', () => {
    expect(canManageRecordsOf(actor('admin'), other)).toBe(true)
    expect(canManageRecordsOf(actor('owner'), profile)).toBe(true)
    expect(canManageRecordsOf(actor('owner'), foreign)).toBe(false)
  })
  test('only the record’s own member can make it private', () => {
    expect(canSetPrivate(actor('owner'), { memberId: 'x' })).toBe(false)
    expect(canSetPrivate(actor('member'), { memberId: 'me' })).toBe(true)
  })
})
