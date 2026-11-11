import type { Relation } from '@jotno/shared/schemas/family'
import { membersMentioned } from '@jotno/shared/search/relations'

/**
 * Words for questions that take several steps: trends and comparisons, interactions and allergies, summaries.
 * English, Bangla and romanised Bangla; matched as substrings of the lower-cased question.
 */
const MULTI_STEP = [
  // trends and comparisons
  'trend',
  'compare',
  'comparison',
  'change',
  'over time',
  'since',
  'increase',
  'decrease',
  'improv',
  'worse',
  'better',
  'between',
  ' vs',
  'versus',
  'history',
  'graph',
  'chart',
  'তুলনা',
  'বেড়েছে',
  'বেড়ে',
  'কমেছে',
  'কমে',
  'পরিবর্তন',
  'ট্রেন্ড',
  'আগের',
  'আগে থেকে',
  'উন্নতি',
  'খারাপ',
  'tulona',
  'bereche',
  'bertese',
  'komeche',
  'komse',
  'aager',
  'unnoti',
  'kharap',
  // interactions and allergies
  'interaction',
  'together',
  'allerg',
  'safe',
  'একসাথে',
  'এলার্জি',
  'অ্যালার্জি',
  'নিরাপদ',
  'eksathe',
  'ekshathe',
  // summaries and whole histories
  'summary',
  'summar',
  'overview',
  'everything',
  'all records',
  'all medicines',
  'সারাংশ',
  'সব রিপোর্ট',
  'সব ওষুধ',
  'sob report',
  'sob oshudh',
  'shob',
]

/** Questions longer than this usually ask for more than one thing. */
const LONG_QUESTION = 160

/**
 * Whether a question needs more reasoning than the admin's default: multi-step wording, more than one family
 * member, several questions at once, or several attached records. Only ever raises the effort (05 §6).
 */
export function needsMoreReasoning(
  question: string,
  members: readonly { id: string; name: string; relation: Relation }[],
  attachedRecords = 0,
): boolean {
  const q = question.toLowerCase()
  if (MULTI_STEP.some((w) => q.includes(w))) return true
  if (membersMentioned(question, members).length >= 2) return true
  if ((question.match(/[?？]/g) ?? []).length >= 2) return true
  return question.length > LONG_QUESTION || attachedRecords >= 2
}
