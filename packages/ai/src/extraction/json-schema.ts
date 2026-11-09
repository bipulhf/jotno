import { z } from 'zod'
import { ExtractionResult } from './schema'

const KEEP = new Set([
  'type',
  'properties',
  'required',
  'items',
  'enum',
  'anyOf',
  'const',
  'description',
  'additionalProperties',
])

/** Strict JSON schema for OpenAI structured outputs: every object closed, every property required. */
export function toStrictSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toStrictSchema)
  if (!node || typeof node !== 'object') return node
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (!KEEP.has(k)) continue
    if (k === 'properties' && v && typeof v === 'object') {
      out.properties = Object.fromEntries(
        Object.entries(v as Record<string, unknown>).map(([pk, pv]) => [pk, toStrictSchema(pv)]),
      )
    } else out[k] = toStrictSchema(v)
  }
  if (out.type === 'object' || out.properties) {
    out.additionalProperties = false
    out.required = Object.keys((out.properties as Record<string, unknown>) ?? {})
  }
  return out
}

export function extractionJsonSchema(): Record<string, unknown> {
  return toStrictSchema(z.toJSONSchema(ExtractionResult, { target: 'draft-7' })) as Record<string, unknown>
}
