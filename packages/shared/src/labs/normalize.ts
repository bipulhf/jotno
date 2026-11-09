import { toLatinDigits } from '../digits'

export type CatalogTest = {
  id: string
  code: string
  nameEn: string
  category: string
  aliases: string[]
  canonicalUnit: string
  conversions: { from: string; factor: number; offset: number }[]
  valueType: 'numeric' | 'qualitative'
}

export type LabFlag = 'low' | 'normal' | 'high' | 'abnormal' | 'unknown'

/** Case/space/punctuation-insensitive key. */
export const nameKey = (s: string) =>
  toLatinDigits(s)
    .toLowerCase()
    .replace(/[\s.()_:,\-–/]+/g, '')
    .trim()

/** pg_trgm-style similarity. */
export function trigramSimilarity(a: string, b: string): number {
  const grams = (s: string) => {
    const set = new Set<string>()
    for (const w of s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)) {
      const p = `  ${w} `
      for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3))
    }
    return set
  }
  const A = grams(a)
  const B = grams(b)
  if (!A.size || !B.size) return 0
  let inter = 0
  for (const g of A) if (B.has(g)) inter++
  return inter / (A.size + B.size - inter)
}

/** Report panel name → catalog category (resolves ambiguous aliases like "TC"). */
export function panelCategory(panel: string | null | undefined): string | null {
  const p = (panel ?? '').toLowerCase()
  if (!p) return null
  if (/cbc|blood count|haemato|hemato|\bhb\b/.test(p)) return 'cbc'
  if (/lipid/.test(p)) return 'lipids'
  if (/rft|renal|kidney/.test(p)) return 'kidney'
  if (/lft|liver/.test(p)) return 'liver'
  if (/thyroid|tft/.test(p)) return 'thyroid'
  if (/urine|r\/e|re\b/.test(p)) return 'urine'
  if (/diabet|sugar|glucose|hba1c/.test(p)) return 'diabetes'
  if (/electrolyte/.test(p)) return 'electrolytes'
  return null
}

/** Normalise unit spellings: mg/dl, mg% → mg/dL; mmol/l → mmol/L; /cumm, /mm3, cells/cmm → /µL; micro/u → µ. */
export function normalizeUnit(unit: string | null | undefined): string | null {
  if (!unit) return null
  let u = toLatinDigits(unit).trim().replace(/\s+/g, '')
  if (!u) return null
  u = u
    .replace(/^micro/i, 'µ')
    .replace(/^μ/, 'µ')
    .replace(/^u(?=(?:mol|IU|g)\b)/, 'µ')
    .replace(/^mcg/i, 'µg')
  const l = u.toLowerCase()
  if (l === 'mg/dl' || l === 'mg%' || l === 'mg/100ml') return 'mg/dL'
  if (l === 'g/dl' || l === 'gm/dl' || l === 'gm%' || l === 'g%') return 'g/dL'
  if (l === 'g/l' || l === 'gm/l') return 'g/L'
  if (l === 'mmol/l') return 'mmol/L'
  if (l === 'mmol/mol') return 'mmol/mol'
  if (l === 'µmol/l' || l === 'umol/l') return 'µmol/L'
  if (l === 'meq/l') return 'mEq/L'
  if (l === 'iu/l') return 'IU/L'
  if (l === 'u/l') return 'U/L'
  if (l === 'mg/l') return 'mg/L'
  if (l === 'ng/ml') return 'ng/mL'
  if (l === 'ng/dl') return 'ng/dL'
  if (l === 'ng/l') return 'ng/L'
  if (l === 'pg/ml') return 'pg/mL'
  if (l === 'nmol/l') return 'nmol/L'
  if (l === 'pmol/l') return 'pmol/L'
  if (l === 'µg/l' || l === 'ug/l') return 'µg/L'
  if (l === 'µiu/ml' || l === 'uiu/ml' || l === 'miu/l') return l === 'miu/l' ? 'mIU/L' : 'µIU/mL'
  if (['/cumm', '/cmm', 'cells/cumm', 'cells/cmm', '/mm3', '/mm³', '/µl', '/ul', 'cells/µl', 'cells/ul'].includes(l))
    return '/µL'
  if (['lakh/cumm', 'lakh/cmm', 'lakh/mm3', 'lakh/µl', 'lakh/ul', 'lac/cumm', 'lacs/cumm'].includes(l)) return 'lakh/µL'
  if (['x10^9/l', '×10^9/l', '×10⁹/l', 'x109/l', '10^9/l'].includes(l)) return '×10⁹/L'
  if (['x10^3/µl', '×10^3/µl', '×10³/µl', 'x10^3/ul', '10^3/ul', 'k/ul', 'k/µl'].includes(l)) return '×10³/µL'
  if (['x10^12/l', '×10^12/l', '×10¹²/l'].includes(l)) return '×10¹²/L'
  if (['million/cumm', 'million/µl', 'million/ul', 'mill/cumm', 'x10^6/µl', '×10^6/µl', '×10⁶/µl'].includes(l))
    return '×10⁶/µL'
  if (l === '%') return '%'
  if (l === 'fl') return 'fL'
  if (l === 'pg') return 'pg'
  if (l === 'mm/1sthr' || l === 'mm/hr' || l === 'mm/1hr' || l === 'mm/h') return 'mm/1st hr'
  return u
}

export function matchTest(
  rawName: string,
  panel: string | null | undefined,
  catalog: CatalogTest[],
): CatalogTest | null {
  const key = nameKey(rawName)
  if (!key) return null
  const category = panelCategory(panel)
  const exact = catalog.filter((t) => [t.nameEn, t.code, ...t.aliases].some((a) => nameKey(a) === key))
  if (exact.length) {
    const short = key.length <= 2
    const inPanel = exact.filter((t) => category && t.category === category)
    if (inPanel.length) return inPanel[0] ?? null
    if (key.length === 1) return null // N / L / E only inside a CBC panel
    if (exact.length > 1) return short ? null : (exact[0] ?? null)
    return exact[0] ?? null
  }
  if (key.length <= 3) return null
  let best: CatalogTest | null = null
  let bestScore = 0
  for (const t of catalog) {
    if (category && t.category !== category) continue
    for (const a of [t.nameEn, ...t.aliases]) {
      const s = trigramSimilarity(rawName, a)
      if (s > bestScore) [best, bestScore] = [t, s]
    }
  }
  return bestScore >= 0.6 ? best : null
}

export function convert(value: number, unit: string | null, test: CatalogTest): number | null {
  if (!test.canonicalUnit) return null
  const u = normalizeUnit(unit)
  if (u === null) return null
  if (u === test.canonicalUnit) return value
  const c = test.conversions.find((x) => normalizeUnit(x.from) === u)
  if (!c) return null
  return Math.round((value * c.factor + c.offset) * 10000) / 10000
}

export function parseNumber(text: string | null | undefined): number | null {
  if (!text) return null
  const s = toLatinDigits(text).replace(/,/g, '').trim()
  const m = /^[<>≤≥]?\s*(-?\d+(?:\.\d+)?)/.exec(s)
  return m ? Number(m[1]) : null
}

/** Printed flag wins; else compare to the report's numeric range; else unknown (no invented ranges). */
export function computeFlag(
  value: number | null,
  refLow: number | null,
  refHigh: number | null,
  flagText: string | null | undefined,
): LabFlag {
  const f = (flagText ?? '').trim().toLowerCase()
  if (/^(h|high|hi|↑|\*h)$/.test(f)) return 'high'
  if (/^(l|low|lo|↓|\*l)$/.test(f)) return 'low'
  if (/^(n|normal)$/.test(f)) return 'normal'
  if (/abnormal|positive|reactive/.test(f)) return 'abnormal'
  if (value === null || (refLow === null && refHigh === null)) return 'unknown'
  if (refLow !== null && value < refLow) return 'low'
  if (refHigh !== null && value > refHigh) return 'high'
  return 'normal'
}

export type LabInput = {
  rawName: string
  panel?: string | null | undefined
  valueText: string
  valueNumber?: number | null | undefined
  unit?: string | null | undefined
  refLow?: number | null | undefined
  refHigh?: number | null | undefined
  flagText?: string | null | undefined
}

export type NormalizedLab = {
  testId: string | null
  testCode: string | null
  valueNum: number | null
  valueCanonical: number | null
  unitCanonical: string | null
  refLowCanonical: number | null
  refHighCanonical: number | null
  flag: LabFlag
  unitRecognised: boolean
}

export function normalizeLab(input: LabInput, catalog: CatalogTest[]): NormalizedLab {
  const test = matchTest(input.rawName, input.panel, catalog)
  const valueNum = input.valueNumber ?? parseNumber(input.valueText)
  const refLow = input.refLow ?? null
  const refHigh = input.refHigh ?? null
  const flag = computeFlag(valueNum, refLow, refHigh, input.flagText)
  if (!test || valueNum === null || test.valueType === 'qualitative') {
    return {
      testId: test?.id ?? null,
      testCode: test?.code ?? null,
      valueNum,
      valueCanonical: null,
      unitCanonical: test?.canonicalUnit || null,
      refLowCanonical: null,
      refHighCanonical: null,
      flag,
      unitRecognised: false,
    }
  }
  const valueCanonical = convert(valueNum, input.unit ?? null, test)
  const ok = valueCanonical !== null
  return {
    testId: test.id,
    testCode: test.code,
    valueNum,
    valueCanonical,
    unitCanonical: test.canonicalUnit,
    refLowCanonical: ok && refLow !== null ? convert(refLow, input.unit ?? null, test) : null,
    refHighCanonical: ok && refHigh !== null ? convert(refHigh, input.unit ?? null, test) : null,
    flag,
    unitRecognised: ok,
  }
}
