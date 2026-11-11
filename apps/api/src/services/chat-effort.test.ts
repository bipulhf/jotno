import { describe, expect, test } from 'bun:test'
import { needsMoreReasoning } from './chat-effort'

const fam = [
  { id: '1', name: 'Bipul', relation: 'self' as const },
  { id: '2', name: 'Rahima', relation: 'mother' as const },
  { id: '3', name: 'Karim', relation: 'father' as const },
]

describe('needsMoreReasoning', () => {
  test('simple lookups stay at the default', () => {
    expect(needsMoreReasoning("What was Ammu's last HbA1c?", fam)).toBe(false)
    expect(needsMoreReasoning('আব্বুর শেষ প্রেসক্রিপশন দেখাও', fam)).toBe(false)
    expect(needsMoreReasoning('napa koto mg', fam)).toBe(false)
  })

  test('trends, comparisons, interactions and summaries need more', () => {
    expect(needsMoreReasoning("How has Ammu's sugar changed this year?", fam)).toBe(true)
    expect(needsMoreReasoning('আম্মুর সুগার কি কমেছে?', fam)).toBe(true)
    expect(needsMoreReasoning('ammur sugar ki komeche', fam)).toBe(true)
    expect(needsMoreReasoning('Can Abbu take Napa and Seclo together?', fam)).toBe(true)
    expect(needsMoreReasoning('আব্বুর সব ওষুধের সারাংশ দাও', fam)).toBe(true)
  })

  test('two members, several questions, or several attached records need more', () => {
    expect(needsMoreReasoning('Ammu and Abbu cholesterol', fam)).toBe(true)
    expect(needsMoreReasoning('Last report? Which doctor?', fam)).toBe(true)
    expect(needsMoreReasoning('What is this?', fam, 2)).toBe(true)
  })
})
