/**
 * Tiny search-param readers for route `validateSearch`. Routes are part of the entry bundle, so this
 * stays free of zod (forms keep zod, in their lazy chunks). Unknown or malformed values become undefined.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)

export const uuid = (v: unknown): string | undefined => (typeof v === 'string' && UUID.test(v) ? v : undefined)

export function oneOf<T extends string>(v: unknown, all: readonly T[]): T | undefined {
  return typeof v === 'string' && (all as readonly string[]).includes(v) ? (v as T) : undefined
}

/** Drop undefined values so optional search keys stay optional (exactOptionalPropertyTypes). */
export function clean<T extends Record<string, unknown>>(o: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>
  }
}
