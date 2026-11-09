/**
 * Post-build step: bundle src/sw/sw.ts into dist/client/sw.js with the precache manifest injected.
 * (vite-plugin-pwa is avoided: known issues with TanStack Start production builds — 03 §8.)
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const webRoot = join(import.meta.dir, '../apps/web')
const clientDir = join(webRoot, 'dist/client')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

const SKIP = [/^sw\.js$/, /\.map$/, /^icons\/(icon-512|icon-maskable-512)\.png$/, /^\.vite\//]
const files = walk(clientDir)
  .map((p) => relative(clientDir, p).replaceAll('\\', '/'))
  .filter((f) => !SKIP.some((re) => re.test(f)))
  .sort()

const hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync(join(clientDir, f)))
const version = hash.digest('hex').slice(0, 12)
const precache = files.map((f) => `/${f}`)

const result = await Bun.build({
  entrypoints: [join(webRoot, 'src/sw/sw.ts')],
  target: 'browser',
  minify: true,
  define: { __JT_PRECACHE__: JSON.stringify(precache), __JT_VERSION__: JSON.stringify(version) },
})
if (!result.success) {
  console.error(result.logs)
  process.exit(1)
}
const out = await result.outputs[0]?.text()
if (!out) throw new Error('empty sw bundle')
writeFileSync(join(clientDir, 'sw.js'), out)
console.log(`sw.js built: version ${version}, ${precache.length} precached files`)
