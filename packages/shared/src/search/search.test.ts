import { describe, expect, test } from 'bun:test'
import { buildChunkText, splitChunks } from './chunk'
import { CitationStream, splitCitations } from './citations'
import { highlightTerms, normalizeQuery, reciprocalRankFusion } from './fusion'
import { membersMentioned, stripPossessive } from './relations'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

describe('chunk text', () => {
  test('prescription: member + relation words, doctor, medicines with generic and pattern', () => {
    const t = buildChunkText({
      type: 'prescription',
      status: 'confirmed',
      title: 'Prof. Dr. Farhana Ahmed',
      recordDate: '2026-10-20',
      notes: null,
      member: { name: 'Abbu', relation: 'father' },
      doctor: { name: 'Prof. Dr. Farhana Ahmed', specialty: 'Cardiology' },
      facility: { name: 'Labaid Cardiac Hospital' },
      diagnoses: ['Hypertension'],
      medicines: [
        {
          name: 'Osartil 50 mg',
          generic: 'Losartan',
          strength: '50 mg',
          dosePattern: '১+০+০',
          timing: 'after_meal',
          durationDays: null,
          isContinuing: true,
          aliases: ['ওসারটিল'],
        },
      ],
    })
    expect(t).toContain('Abbu (father, dad, abbu, abba, baba, বাবা, আব্বু, আব্বা)')
    expect(t).toContain('October 2026')
    expect(t).toContain('Doctor: Prof. Dr. Farhana Ahmed, Cardiology')
    expect(t).toContain('Osartil 50 mg ওসারটিল (Losartan) 1+0+0 after meal continue')
    expect(t).toContain('Diagnoses: Hypertension')
  })

  test('lab tests carry both names, flag and range; file-only keeps the basics only', () => {
    const lab = buildChunkText({
      type: 'test_report',
      status: 'confirmed',
      title: null,
      recordDate: '2026-11-03',
      notes: null,
      member: { name: 'Ammu', relation: 'mother' },
      tests: [
        { name: 'HbA1c', aliases: ['এইচবিএওয়ানসি'], value: '7.8', unit: '%', flag: 'high', refLow: 4, refHigh: 6 },
      ],
    })
    expect(lab).toContain('HbA1c এইচবিএওয়ানসি 7.8 % (high, ref 4–6)')
    expect(lab).toContain('মা')
    const fileOnly = buildChunkText({
      type: 'other',
      status: 'file_only',
      title: 'Discharge',
      recordDate: null,
      notes: 'dengue',
      member: { name: 'Bipul', relation: 'self' },
      medicines: [
        {
          name: 'Secret',
          generic: null,
          strength: null,
          dosePattern: null,
          timing: null,
          durationDays: null,
          isContinuing: false,
        },
      ],
    })
    expect(fileOnly).not.toContain('Secret')
    expect(fileOnly).toContain('Notes: dengue')
  })

  test('long text splits on lines and repeats the header', () => {
    const text = ['[Header]', ...Array.from({ length: 50 }, (_, i) => `line ${i} ${'x'.repeat(100)}`)].join('\n')
    const parts = splitChunks(text, 1000)
    expect(parts.length).toBeGreaterThan(4)
    for (const p of parts) {
      expect(p.startsWith('[Header]')).toBe(true)
      expect(p.length).toBeLessThanOrEqual(1000)
    }
    expect(splitChunks('short')).toEqual(['short'])
  })
})

describe('query & fusion', () => {
  test('normalise', () => {
    expect(normalizeQuery('  HbA1c  ২০২৬ ')).toBe('hba1c 2026')
    expect(highlightTerms('napa, এক্সট্রা x')).toEqual(['napa', 'এক্সট্রা'])
  })
  test('RRF adds up across lists and keeps ties stable', () => {
    const r = reciprocalRankFusion([
      ['a', 'b', 'c'],
      ['b', 'a'],
      ['d', 'b'],
    ])
    expect(r[0]?.id).toBe('b')
    expect(r.map((x) => x.id)).toEqual(['b', 'a', 'd', 'c'])
  })
})

describe('relations', () => {
  const fam = [
    { id: '1', name: 'Bipul', relation: 'self' as const },
    { id: '2', name: 'Ammu', relation: 'mother' as const },
    { id: '3', name: 'Abbu', relation: 'father' as const },
  ]
  test('names and relation words in bn / en / romanised, with possessives', () => {
    expect(stripPossessive('আম্মুর')).toBe('আম্মু')
    expect(membersMentioned('আম্মুর HbA1c কেমন বদলেছে?', fam).map((m) => m.id)).toEqual(['2'])
    expect(membersMentioned('Show Abbu’s last ECG', fam).map((m) => m.id)).toEqual(['3'])
    expect(membersMentioned("my father's medicines", fam).map((m) => m.id)).toEqual(['3'])
    expect(membersMentioned('মায়ের প্রেসার', fam).map((m) => m.id)).toEqual(['2'])
  })
})

describe('citations', () => {
  test('valid markers become numbered placeholders; unknown ids dropped; markers split across deltas', () => {
    const cs = new CitationStream((id) => id === A || id === B)
    const out: string[] = []
    const cited: number[] = []
    for (const d of [
      'HbA1c was 7.8 % [[re',
      `c:${A}]]. Then 7.1 %`,
      ` [[rec:${B}]] and [[rec:${A}]]`,
      ' [[rec:33333333-3333-4333-8333-333333333333]].',
    ]) {
      const r = cs.push(d)
      out.push(r.text)
      cited.push(...r.cited.map((c) => c.n))
    }
    out.push(cs.finish().text)
    expect(out.join('')).toBe('HbA1c was 7.8 % {{c:1}}. Then 7.1 % {{c:2}} and {{c:1}} .')
    expect(cited).toEqual([1, 2])
    expect(cs.all).toEqual([
      { n: 1, recordId: A },
      { n: 2, recordId: B },
    ])
  })
  test('unfinished marker at the end is dropped; split for rendering', () => {
    const cs = new CitationStream(() => true)
    cs.push('Done [[rec:12')
    expect(cs.finish().text).toBe('')
    expect(splitCitations('a{{c:1}} b{{c:2}}')).toEqual([
      { kind: 'text', text: 'a' },
      { kind: 'cite', n: 1 },
      { kind: 'text', text: ' b' },
      { kind: 'cite', n: 2 },
    ])
  })
})
