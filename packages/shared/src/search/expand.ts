import { normalizeQuery } from './fusion'
import { stripPossessive } from './relations'

/**
 * Question words that never appear in a record, in English, Bangla and romanised Bangla. Left in, they make a
 * keyword search for "ammur sugar koto" or "আম্মুর শেষ রিপোর্ট কবে" find nothing.
 */
const FILLER = new Set([
  // English
  'what',
  'whats',
  'when',
  'where',
  'which',
  'who',
  'how',
  'much',
  'many',
  'is',
  'was',
  'are',
  'were',
  'the',
  'a',
  'an',
  'of',
  'for',
  'in',
  'on',
  'to',
  'my',
  'me',
  'show',
  'tell',
  'find',
  'did',
  'does',
  'do',
  'last',
  'latest',
  'recent',
  'all',
  'any',
  'please',
  'about',
  // romanised Bangla
  'koto',
  'ki',
  'kii',
  'kobe',
  'kon',
  'konta',
  'kothay',
  'kothai',
  'chilo',
  'silo',
  'ache',
  'ase',
  'hoyeche',
  'hoise',
  'dekhao',
  'dekhan',
  'bolo',
  'bolen',
  'shesh',
  'sesh',
  'ar',
  'aar',
  'er',
  'r',
  'ta',
  'ti',
  'gulo',
  'koyta',
  'koto',
  'din',
  'dao',
  'den',
  // Bangla
  'কত',
  'কী',
  'কি',
  'কবে',
  'কোন',
  'কোনটা',
  'কোথায়',
  'ছিল',
  'আছে',
  'হয়েছে',
  'দেখাও',
  'দেখান',
  'বলো',
  'বলুন',
  'শেষ',
  'আর',
  'টা',
  'টি',
  'গুলো',
  'কয়টা',
  'দাও',
  'দিন',
])

/**
 * Words people use for things the records name in English (how chunks are written, 05 §3): Bangla and
 * romanised Bangla for document kinds, the parts of a record, and the loan words families use for tests.
 */
const SAME_AS: Record<string, string[]> = {
  oshudh: ['medicines'],
  oshud: ['medicines'],
  osudh: ['medicines'],
  oushodh: ['medicines'],
  ওষুধ: ['medicines'],
  ঔষধ: ['medicines'],
  daktar: ['doctor'],
  dakter: ['doctor'],
  ডাক্তার: ['doctor'],
  riport: ['report'],
  রিপোর্ট: ['report'],
  টেস্ট: ['test'],
  porikkha: ['test'],
  পরীক্ষা: ['test'],
  বিল: ['bill'],
  khoroch: ['bill'],
  খরচ: ['bill'],
  প্রেসক্রিপশন: ['prescription'],
  haspatal: ['facility', 'hospital'],
  হাসপাতাল: ['facility', 'hospital'],
  hospital: ['facility', 'hospital'],
  clinic: ['facility', 'clinic'],
  ক্লিনিক: ['facility', 'clinic'],
  tika: ['vaccination'],
  টিকা: ['vaccination'],
  সুগার: ['sugar'],
  shugar: ['sugar'],
  প্রেসার: ['pressure'],
  presar: ['pressure'],
  jor: ['fever'],
  jwor: ['fever'],
  জ্বর: ['fever'],
  kashi: ['cough'],
  কাশি: ['cough'],
  sordi: ['cold'],
  সর্দি: ['cold'],
  ব্যথা: ['pain'],
  betha: ['pain'],
  batha: ['pain'],
}

/**
 * Search words from a free-text query (05 §4): question words dropped, possessive endings removed ("ammur" →
 * "ammu", "আম্মুর" → "আম্মু") and Bangla or romanised words for what records name in English added. Used for an
 * any-word keyword search beside the all-words one; returns [] when nothing is left.
 */
export function expandQuery(q: string): string[] {
  const out = new Set<string>()
  for (const raw of normalizeQuery(q).split(/[^\p{L}\p{M}\p{N}.]+/u)) {
    const t = raw.replace(/^\.+|\.+$/g, '')
    if (!t || FILLER.has(t)) continue
    // a stripped form that isn't a word ("sugar" → "suga") matches nothing, so it costs nothing to try
    const base = stripPossessive(t)
    for (const w of base === t ? [t] : [t, base]) {
      if (w.length < (w === t ? 2 : 3) || FILLER.has(w)) continue
      out.add(w)
      for (const s of SAME_AS[w] ?? []) out.add(s)
    }
  }
  return [...out]
}
