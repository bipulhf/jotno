/**
 * Landing page screenshots (07 phase 9): real screens from `bun run ux:shots -- --phase landing --only home,ask`,
 * cropped to one phone screen and saved as small WebP files in apps/web/public/shots.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from '../apps/api/node_modules/sharp'
import { ROOT } from './lib/stack'

const SRC = join(ROOT, 'e2e/ux-shots/phase-landing')
const OUT = join(ROOT, 'apps/web/public/shots')
mkdirSync(OUT, { recursive: true })

for (const [name, file] of [
  ['home', 'home__with-records__360'],
  ['ask', 'ask__chat-history__360'],
] as const) {
  for (const lang of ['bn', 'en'] as const) {
    const src = join(SRC, `${file}__${lang}__light.png`)
    const img = sharp(src)
    const meta = await img.metadata()
    const w = meta.width ?? 1080
    // one phone screen (360 × 760 CSS px), whatever the capture scale
    const h = Math.min(meta.height ?? w * 2, Math.round((w / 360) * 760))
    await img
      .extract({ left: 0, top: 0, width: w, height: h })
      .resize({ width: 600 })
      .webp({ quality: 78 })
      .toFile(join(OUT, `${name}-${lang}.webp`))
    console.log(`shots/${name}-${lang}.webp`)
  }
}
