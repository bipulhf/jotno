import { describe, expect, test } from 'bun:test'
import { LoginInput, passwordStrength, SignupInput } from './auth'
import { AddMemberInput, defaultFamilyName, UpdateFamilyInput, UpdateMemberInput } from './family'

describe('auth schemas', () => {
  test('signup normalizes phone (Bangla digits) and requires consents', () => {
    const ok = SignupInput.safeParse({
      name: 'Bipul',
      phone: '০১৭১১০০০০০১',
      password: 'longenough',
      consentTerms: true,
      consentAi: true,
    })
    expect(ok.success && ok.data.phone).toBe('+8801711000001')
    const noConsent = SignupInput.safeParse({
      name: 'Bipul',
      phone: '01711000001',
      password: 'longenough',
      consentTerms: true,
      consentAi: false,
    })
    expect(noConsent.success).toBe(false)
  })
  test('invalid phone reports PHONE_INVALID', () => {
    const r = LoginInput.safeParse({ phone: '01211000001', password: 'x' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0]?.message).toBe('PHONE_INVALID')
  })
  test('short password reports PASSWORD_TOO_WEAK', () => {
    const r = SignupInput.safeParse({
      name: 'B',
      phone: '01711000001',
      password: 'short',
      consentTerms: true,
      consentAi: true,
    })
    expect(!r.success && r.error.issues[0]?.message).toBe('PASSWORD_TOO_WEAK')
  })
  test('empty email allowed, bad email rejected', () => {
    const base = { name: 'B', phone: '01711000001', password: 'longenough', consentTerms: true, consentAi: true }
    expect(SignupInput.safeParse({ ...base, email: '' }).success).toBe(true)
    expect(SignupInput.safeParse({ ...base, email: 'nope' }).success).toBe(false)
  })
  test('password strength', () => {
    expect(passwordStrength('')).toBe(0)
    expect(passwordStrength('abc')).toBe(1)
    expect(passwordStrength('aaaaaaaaaa')).toBe(1)
    expect(passwordStrength('12345678')).toBe(1)
    expect(passwordStrength('goodpass9')).toBe(2)
    expect(passwordStrength('Goodpass9')).toBe(3)
    expect(passwordStrength('Good pass 9 long!')).toBe(4)
  })
})

describe('family schemas', () => {
  test('add member discriminates by kind', () => {
    expect(AddMemberInput.safeParse({ kind: 'profile', name: 'Ayaan', relation: 'son' }).success).toBe(true)
    expect(AddMemberInput.safeParse({ kind: 'login', name: 'Rafi', relation: 'brother' }).success).toBe(false)
    const login = AddMemberInput.safeParse({ kind: 'login', name: 'Rafi', relation: 'brother', phone: '01711000004' })
    expect(login.success && login.data.kind === 'login' && login.data.phone).toBe('+8801711000004')
  })
  test('update member validates allergies and dates', () => {
    expect(UpdateMemberInput.safeParse({ allergies: [{ name: 'Penicillin', severity: 'severe' }] }).success).toBe(true)
    expect(UpdateMemberInput.safeParse({ dob: '2026-02-30' }).success).toBe(false)
  })
  test('reminder slots HH:MM', () => {
    expect(
      UpdateFamilyInput.safeParse({
        reminderSlots: { morning: '08:00', noon: '14:00', evening: '18:00', night: '21:00' },
      }).success,
    ).toBe(true)
    expect(
      UpdateFamilyInput.safeParse({
        reminderSlots: { morning: '8:00', noon: '14:00', evening: '18:00', night: '21:00' },
      }).success,
    ).toBe(false)
  })
  test('default family name', () => {
    expect(defaultFamilyName('Bipul Hasan', 'en')).toBe("Bipul's family")
    expect(defaultFamilyName('বিপুল হাসান', 'bn')).toBe('বিপুল-এর পরিবার')
  })
})
