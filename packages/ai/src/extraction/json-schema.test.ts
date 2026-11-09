import { expect, test } from 'bun:test'
import { extractionJsonSchema } from './json-schema'

type Node = {
  type?: string | string[]
  properties?: Record<string, Node>
  required?: string[]
  additionalProperties?: boolean
  items?: Node
  anyOf?: Node[]
}

function walk(n: Node, visit: (n: Node) => void) {
  visit(n)
  for (const v of Object.values(n.properties ?? {})) walk(v, visit)
  if (n.items) walk(n.items, visit)
  for (const a of n.anyOf ?? []) walk(a, visit)
}

test('extraction schema is strict: objects closed, all keys required, no unsupported keywords', () => {
  const s = extractionJsonSchema() as Node
  let objects = 0
  walk(s, (n) => {
    if (n.properties) {
      objects++
      expect(n.additionalProperties).toBe(false)
      expect(new Set(n.required)).toEqual(new Set(Object.keys(n.properties)))
    }
    expect(
      Object.keys(n).every((k) =>
        [
          'type',
          'properties',
          'required',
          'items',
          'enum',
          'anyOf',
          'const',
          'description',
          'additionalProperties',
        ].includes(k),
      ),
    ).toBe(true)
  })
  expect(objects).toBeGreaterThan(6)
  expect(s.properties?.medicines?.items?.properties?.dosePattern).toBeTruthy()
})
