import { describe, expect, test } from 'bun:test'
import { medicinePickText, readPicks } from './medicine-pick'

const items = [
  { rawText: 'Tab. Fexo 120', candidates: ['Fexo 120 mg tablet (Fexofenadine)', 'Fexo 180 mg tablet (Fexofenadine)'] },
  { rawText: 'Tab. Xyzolin 10', candidates: ['Xyzal 5 mg tablet (Levocetirizine)'] },
]

describe('medicine second look', () => {
  test('question lists each line with numbered candidates', () => {
    const t = medicinePickText(items)
    expect(t).toContain('Line 1: first read as "Tab. Fexo 120"')
    expect(t).toContain('  2. Fexo 180 mg tablet (Fexofenadine)')
    expect(t).toContain('Line 2: first read as "Tab. Xyzolin 10"')
  })

  test('answers map to 0-based candidates; null stays null', () => {
    expect(
      readPicks(items, {
        picks: [
          { line: 1, choice: 1 },
          { line: 2, choice: null },
        ],
      }),
    ).toEqual([0, null])
  })

  test('unknown lines, out-of-range numbers and repeats are ignored', () => {
    expect(
      readPicks(items, {
        picks: [
          { line: 3, choice: 1 },
          { line: 2, choice: 4 },
          { line: 1, choice: 2 },
          { line: 1, choice: 1 },
        ],
      }),
    ).toEqual([1, null])
  })
})
