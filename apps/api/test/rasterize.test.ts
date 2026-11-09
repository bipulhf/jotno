import { describe, expect, test } from 'bun:test'
import { rasterizePdf } from '../src/jobs/process-upload'
import { fixture } from './helpers'

describe('rasterizePdf', () => {
  test('10-page PDF: every page is read before the temp dir is removed', async () => {
    const pages = await rasterizePdf(await fixture('lab-10page.pdf'))
    expect(pages.length).toBe(10)
    for (const p of pages) expect([p[0], p[1]]).toEqual([0xff, 0xd8])
  })
})
