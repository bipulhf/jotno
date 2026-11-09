import type { Relation } from '../schemas/family'

/**
 * Words families use for each relation, in English, Bangla and romanised Bangla. Indexed with the
 * member's name so "আম্মুর সুগার" / "ammur sugar" / "mother's sugar" reach the same records (05 §3).
 */
export const RELATION_WORDS: Record<Relation, readonly string[]> = {
  self: ['self', 'me', 'myself', 'আমি', 'আমার', 'নিজে'],
  spouse: ['spouse', 'wife', 'husband', 'স্ত্রী', 'স্বামী', 'বউ', 'bou', 'jamai'],
  father: ['father', 'dad', 'abbu', 'abba', 'baba', 'বাবা', 'আব্বু', 'আব্বা'],
  mother: ['mother', 'mom', 'ammu', 'amma', 'ma', 'মা', 'আম্মু', 'আম্মা'],
  son: ['son', 'ছেলে', 'chele'],
  daughter: ['daughter', 'মেয়ে', 'meye'],
  brother: ['brother', 'ভাই', 'bhai', 'bhaiya', 'ভাইয়া'],
  sister: ['sister', 'বোন', 'bon', 'apu', 'আপু'],
  grandfather: ['grandfather', 'দাদা', 'নানা', 'dada', 'nana'],
  grandmother: ['grandmother', 'দাদি', 'নানি', 'dadi', 'nani'],
  father_in_law: ['father-in-law', 'শ্বশুর', 'shoshur'],
  mother_in_law: ['mother-in-law', 'শাশুড়ি', 'shashuri'],
  other: [],
}

/** Bangla possessive/case endings: "আম্মুর" → "আম্মু", "বাবার" → "বাবা", "ammur" → "ammu". */
export function stripPossessive(word: string): string {
  const w = word.toLowerCase()
  for (const suf of ['য়ের', 'ের', 'র', 'কে', "'s", 'er', 'r']) {
    if (w.length > suf.length + 1 && w.endsWith(suf)) return w.slice(0, -suf.length)
  }
  return w
}

/** Members a free-text question refers to, by name or relation word. */
export function membersMentioned<M extends { id: string; name: string; relation: Relation }>(
  text: string,
  members: readonly M[],
): M[] {
  const tokens = new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{M}\p{N}'-]+/u)
      .filter(Boolean)
      .flatMap((t) => [t, stripPossessive(t)]),
  )
  return members.filter((m) => {
    const first = m.name.toLowerCase().split(/\s+/)[0] ?? ''
    if (tokens.has(first)) return true
    return RELATION_WORDS[m.relation].some((w) => tokens.has(w.toLowerCase()))
  })
}
