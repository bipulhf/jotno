/**
 * What a tool hands the model is kept to about 4k tokens (05 §10). Bangla runs near one token for every two or
 * three characters, so the limit is counted in characters of the JSON the model reads.
 */
export const MAX_RESULT_CHARS = 12_000
const NOTE =
  'Some lists were shortened to fit. Ask again for a narrower set (one member, dates, a type) to see the rest.'
/** Long text left after the lists are short is cut to this. */
const TEXT_CHARS = 600

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

const size = (v: unknown) => JSON.stringify(v)?.length ?? 0

type Pick = { list: Json[]; chars: number }

/**
 * The list to shorten: the one taking the most room. When most of a list's room is another list inside one of
 * its items (a doctor with hundreds of visits), the inner one is chosen, so the outer items all stay.
 */
function longestList(v: Json): Pick | null {
  if (!v || typeof v !== 'object') return null
  let inner: Pick | null = null
  for (const child of Array.isArray(v) ? v : Object.values(v)) {
    const found = longestList(child)
    if (found && (!inner || found.chars > inner.chars)) inner = found
  }
  if (!Array.isArray(v) || v.length < 2) return inner
  const own = { list: v, chars: size(v) }
  return inner && inner.chars * 2 >= own.chars ? inner : own
}

function cutText(v: Json): Json {
  if (typeof v === 'string') return v.length > TEXT_CHARS ? `${v.slice(0, TEXT_CHARS)}…` : v
  if (!v || typeof v !== 'object') return v
  if (Array.isArray(v)) return v.map(cutText)
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cutText(x)]))
}

/**
 * Fit a tool result into the limit: the list taking the most room loses its second half, again and again, and
 * if that is not enough long text is cut. The result then says it was shortened, so the model asks for a
 * narrower set instead of reading a cut-off list as the whole.
 */
export function fitResult<T extends object>(result: T, maxChars = MAX_RESULT_CHARS): T & { truncated?: string } {
  if (size(result) <= maxChars) return result
  let fitted = JSON.parse(JSON.stringify(result)) as Json
  for (let i = 0; i < 64 && size(fitted) > maxChars; i++) {
    const longest = longestList(fitted)
    if (!longest) break
    longest.list.length = Math.ceil(longest.list.length / 2)
  }
  if (size(fitted) > maxChars) fitted = cutText(fitted)
  return { ...(fitted as object), truncated: NOTE } as T & { truncated: string }
}
