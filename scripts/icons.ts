/**
 * Copy PWA icons from docs/assets and produce small in-app logo variants.
 * Run: bun run scripts/icons.ts
 */
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from '../apps/api/node_modules/sharp'

const root = join(import.meta.dir, '..')
const assets = join(root, 'docs/assets')
const out = join(root, 'apps/web/public/icons')
mkdirSync(out, { recursive: true })

for (const f of [
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'favicon-32.png',
  'favicon-48.png',
]) {
  copyFileSync(join(assets, f), join(out, f))
}
for (const size of [48, 96, 192]) {
  await sharp(join(assets, 'logo.png'))
    .resize({ height: size })
    .webp({ quality: 90 })
    .toFile(join(out, `logo-${size}.webp`))
  await sharp(join(assets, 'logo.png'))
    .resize({ height: size })
    .png({ compressionLevel: 9 })
    .toFile(join(out, `logo-${size}.png`))
}
// small monochrome badge for Android notification tray
await sharp(join(assets, 'icon-192.png')).resize(96, 96).grayscale().png().toFile(join(out, 'badge-96.png'))
console.log('icons written to', out)
