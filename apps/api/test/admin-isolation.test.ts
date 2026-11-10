import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/**
 * 03 §5.3 / 07 phase 8: the platform admin panel never reads records, files, lab results, medicines,
 * chats or shares. Walk every module the admin routes import (transitively, inside apps/api/src) and
 * fail if any of them imports a table holding medical content.
 */
const SRC = join(import.meta.dir, '../src')
const FORBIDDEN_SCHEMAS = ['records', 'chat', 'sharing', 'search', 'reminders']

function localImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const out: string[] = []
  for (const m of text.matchAll(/^\s*import[^'"]*from\s+['"](\.{1,2}\/[^'"]+)['"]/gm)) {
    const base = resolve(dirname(file), m[1] as string)
    for (const cand of [`${base}.ts`, join(base, 'index.ts')]) if (existsSync(cand)) out.push(cand)
  }
  return out
}

function schemaImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  return [...text.matchAll(/from\s+['"]@jotno\/db\/schema\/([a-z-]+)['"]/g)].map((m) => m[1] as string)
}

function walk(entry: string): Map<string, string[]> {
  const seen = new Map<string, string[]>()
  const queue = [entry]
  while (queue.length) {
    const f = queue.pop() as string
    if (seen.has(f)) continue
    seen.set(f, schemaImports(f))
    queue.push(...localImports(f))
  }
  return seen
}

describe('admin isolation', () => {
  test('nothing reachable from the admin routes imports a medical-content table', () => {
    const graph = walk(join(SRC, 'routes/admin.ts'))
    expect(graph.size).toBeGreaterThan(5)
    const offenders = [...graph.entries()]
      .filter(([, schemas]) => schemas.some((s) => FORBIDDEN_SCHEMAS.includes(s)))
      .map(([f, schemas]) => `${f.replace(SRC, 'src')}: ${schemas.join(', ')}`)
    expect(offenders).toEqual([])
  })
})
