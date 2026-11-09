import { describe, expect, test } from 'vitest'
import { detectDocument, type Pixels, scanEnhance } from './scan'

function make(width: number, height: number, fn: (x: number, y: number) => [number, number, number]): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fn(x, y)
      const i = (y * width + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = 255
    }
  return { data, width, height }
}
const at = (p: Pixels, x: number, y: number) => p.data[(y * p.width + x) * 4] ?? 0

describe('scanEnhance', () => {
  test('shadowed paper becomes near-white while ink stays dark', () => {
    // paper with a left-to-right shadow gradient (200 → 140) and an ink stripe
    const p = make(200, 160, (x, y) => {
      const paper = 200 - (x / 200) * 60
      if (y > 70 && y < 76 && x > 20 && x < 180) return [40, 40, 60]
      return [paper, paper, paper - 15]
    })
    const before = at(p, 190, 20)
    scanEnhance(p)
    expect(at(p, 190, 20)).toBeGreaterThan(before + 40)
    expect(at(p, 10, 20)).toBeGreaterThan(235)
    expect(at(p, 100, 73)).toBeLessThan(90)
  })
})

describe('detectDocument', () => {
  test('finds a bright page on a dark table', () => {
    const p = make(120, 160, (x, y) => (x >= 20 && x < 100 && y >= 15 && y < 145 ? [235, 232, 225] : [70, 55, 40]))
    const r = detectDocument(p)
    expect(r).not.toBeNull()
    expect(r!.x).toBeGreaterThanOrEqual(17)
    expect(r!.x).toBeLessThanOrEqual(21)
    expect(r!.w).toBeGreaterThan(76)
    expect(r!.w).toBeLessThan(86)
    expect(r!.h).toBeGreaterThan(126)
  })
  test('returns null when the paper fills the frame (nothing to crop)', () => {
    expect(detectDocument(make(100, 100, () => [240, 240, 240]))).toBeNull()
  })
  test('returns null for a dark photo with no paper', () => {
    expect(detectDocument(make(100, 100, () => [30, 30, 30]))).toBeNull()
  })
})
