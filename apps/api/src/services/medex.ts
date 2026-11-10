import { drugs } from '@jotno/db/schema/reference'
import { sql } from 'drizzle-orm'
import { env } from '../config'
import { db } from '../db'
import { logger } from '../logger'

/**
 * Fallback for medicines missing from the database: look the name up on MedEx (medex.com.bd), save what is
 * found as unverified `medex` rows, and let the normal matching pick them up. Only the cleaned medicine name
 * is sent, never anything about the family or the prescription.
 */
export const MEDEX_SOURCE = 'medex'
const BASE = 'https://medex.com.bd'
const UA = 'Mozilla/5.0 (compatible; JotnoMedicineLookup/1.0; +https://jotno.bipulhf.dev)'
const MAX_BRANDS = 4
const CACHE_MS = 24 * 60 * 60 * 1000
/** At most this many MedEx requests a minute from this process (search + brand pages). */
const PER_MINUTE = 30

export type MedexBrand = {
  id: string
  brandName: string
  genericName: string
  strength: string | null
  form: string | null
  manufacturer: string | null
  unitPrice: number | null
  packageInfo: string | null
}

type SearchHit = { id: string; url: string; title: string }

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;| /g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Brand results of a MedEx search page ("Decaren 100 mg (Capsule)" → id 34181). */
export function parseMedexSearch(html: string): SearchHit[] {
  const out: SearchHit[] = []
  const re = /<a href="(https:\/\/medex\.com\.bd\/brands\/(\d+)\/[^"]+)">([\s\S]*?)<\/a>/g
  for (const m of html.matchAll(re)) {
    const [, url, id, title] = m
    if (!url || !id || out.some((h) => h.id === id)) continue
    out.push({ id, url, title: decode(title ?? '') })
  }
  return out
}

/** The fields of a MedEx brand page: name, form, generic, strength, maker, unit price and packs. */
export function parseMedexBrand(id: string, html: string): MedexBrand | null {
  const field = (title: string) => {
    const m = new RegExp(`<div[^>]*title="${title}"[^>]*>([\\s\\S]*?)</div>`).exec(html)
    return m ? decode(m[1] ?? '') || null : null
  }
  const h1 = /<h1[^>]*class="[^"]*brand[^"]*"[^>]*>([\s\S]*?)<\/h1>/.exec(html)
  if (!h1) return null
  const heading = h1[1] ?? ''
  const brandName = decode(heading.replace(/<small[\s\S]*?<\/small>/g, ''))
  const form = (/<small[^>]*title="Dosage Form"[^>]*>([\s\S]*?)<\/small>/.exec(heading) ?? [])[1]
  const genericName = field('Generic Name')
  if (!brandName || !genericName) return null
  const pack = /package-container[^>]*>([\s\S]*?)<\/div>\s*<\/div>/.exec(html)
  // "Price Unavailable Strip Price: ৳ 0.00" says nothing
  const packText = pack
    ? decode(pack[1] ?? '')
        .replace(/Price Unavailable/i, '')
        .replace(/\S+ Price:\s*৳\s*0\.00/g, '')
        .trim()
    : ''
  const price = /Unit Price:\s*৳\s*([\d,]+(?:\.\d+)?)/.exec(packText)
  const unitPrice = price ? Number((price[1] ?? '').replace(/,/g, '')) : null
  return {
    id,
    brandName,
    genericName,
    strength: field('Strength'),
    form: form ? decode(form).toLowerCase() : null,
    manufacturer: field('Manufactured by'),
    unitPrice: unitPrice && Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : null,
    packageInfo: packText || null,
  }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>
let fetchImpl: Fetch = (url, init) => fetch(url, init)
let stubbed = false
/** Tests swap in a stub (which also turns the lookup on); nothing in tests reaches the real site. */
export function setMedexFetch(f: Fetch | null): void {
  fetchImpl = f ?? ((url, init) => fetch(url, init))
  stubbed = Boolean(f)
}

const cache = new Map<string, { at: number; found: number }>()
let windowStart = 0
let windowCount = 0
const allow = () => {
  const now = Date.now()
  if (now - windowStart > 60_000) {
    windowStart = now
    windowCount = 0
  }
  windowCount++
  return windowCount <= PER_MINUTE
}

async function getPage(url: string): Promise<string | null> {
  if (!allow()) return null
  const res = await fetchImpl(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(6000) })
  return res.ok ? await res.text() : null
}

export const medexEnabled = () => stubbed || env().MEDEX_LOOKUP === 'on'

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length] ?? 0
}

/**
 * The result is the same brand as the name asked for, give or take a letter or two (the brand part of
 * "ErtuMet 2.5 mg+500 mg (Tablet)" is "ErtuMet"), so a search for "cardi-q" never saves "Cardicam".
 */
export function sameBrand(name: string, title: string): boolean {
  const brand = letters(title.split(/\s(?=[\d.(])/)[0] ?? title)
  const asked = letters(name)
  if (asked.length < 3 || !brand) return false
  const allowed = asked.length <= 3 ? 0 : asked.length <= 7 ? 1 : 2
  return brand[0] === asked[0] && editDistance(brand, asked) <= allowed
}

/**
 * Look a medicine name up on MedEx and save the brands found (up to four). Returns how many rows were saved
 * or refreshed; 0 when nothing was found, the lookup is off, or the same name was tried in the last day.
 */
export async function findOnMedex(name: string): Promise<number> {
  const q = name
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)
  if (!medexEnabled() || q.length < 3) return 0
  const key = q.toLowerCase()
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return 0
  cache.set(key, { at: Date.now(), found: 0 })
  try {
    const page = await getPage(`${BASE}/search?search=${encodeURIComponent(q)}`)
    if (!page) return 0
    const hits = parseMedexSearch(page)
      .filter((h) => sameBrand(q, h.title))
      .slice(0, MAX_BRANDS)
    const found: MedexBrand[] = []
    for (const h of hits) {
      const html = await getPage(h.url)
      const b = html ? parseMedexBrand(h.id, html) : null
      if (b) found.push(b)
    }
    if (!found.length) return 0
    const saved = await db()
      .insert(drugs)
      .values(
        found.map((b) => ({
          externalId: `medex:${b.id}`,
          brandName: b.brandName,
          genericName: b.genericName,
          strength: b.strength,
          form: b.form,
          manufacturer: b.manufacturer,
          unitPrice: b.unitPrice,
          packageInfo: b.packageInfo,
          inProduction: true,
          verified: false,
          source: MEDEX_SOURCE,
        })),
      )
      .onConflictDoUpdate({
        target: drugs.externalId,
        set: { unitPrice: sql`excluded.unit_price`, packageInfo: sql`excluded.package_info`, updatedAt: sql`now()` },
      })
      .returning({ id: drugs.id })
    cache.set(key, { at: Date.now(), found: saved.length })
    return saved.length
  } catch (e) {
    // the name itself is not logged (it comes from a family's prescription)
    logger().warn('medex lookup failed', { err: e instanceof Error ? e.name : 'error' })
    return 0
  }
}

/** Forget earlier lookups (tests). */
export const clearMedexCache = () => cache.clear()
