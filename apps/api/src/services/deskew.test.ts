import { describe, expect, test } from 'bun:test'
import sharp from 'sharp'
import { estimateSkew, straightenForAi } from './deskew'

/** What may be left after straightening: below the angle we bother to fix. */
const MIN_LEFT = 0.75

/** A white page with dark "text lines", turned by `angle` degrees (clockwise positive, as sharp does). */
async function page(angle: number): Promise<Buffer> {
  const lines = Array.from({ length: 18 }, (_, i) => {
    const y = 80 + i * 45
    // words of different lengths on each line
    return Array.from({ length: 6 }, (_, j) => {
      const x = 60 + j * 110
      const w = 50 + ((i * 7 + j * 13) % 45)
      return `<rect x="${x}" y="${y}" width="${w}" height="12" fill="#222"/>`
    }).join('')
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#fff"/>${lines}</svg>`
  return sharp(Buffer.from(svg)).rotate(angle, { background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer()
}

async function skewOf(jpeg: Uint8Array): Promise<number> {
  const { data, info } = await sharp(jpeg).greyscale().raw().toBuffer({ resolveWithObject: true })
  return estimateSkew(new Uint8Array(data), info.width, info.height)
}

describe('deskew', () => {
  test('finds the tilt of text lines either way', async () => {
    expect(await skewOf(await page(4))).toBeCloseTo(4, 0)
    expect(await skewOf(await page(-6))).toBeCloseTo(-6, 0)
  })

  test('a straight page or a slight tilt is left alone', async () => {
    expect(await skewOf(await page(0))).toBe(0)
    expect(await skewOf(await page(0.4))).toBe(0)
  })

  test('a blank page has no tilt', () => {
    expect(estimateSkew(new Uint8Array(400 * 500).fill(250), 400, 500)).toBe(0)
  })

  test('the AI copy of a tilted page comes out straight; a straight page is returned as is', async () => {
    const tilted = await page(5)
    expect(Math.abs(await skewOf(await straightenForAi(tilted)))).toBeLessThan(MIN_LEFT)
    const straight = await page(0)
    expect(await straightenForAi(straight)).toBe(straight)
  })

  test('bytes that are not an image come back unchanged', async () => {
    const junk = new Uint8Array([1, 2, 3])
    expect(await straightenForAi(junk)).toBe(junk)
  })
})
