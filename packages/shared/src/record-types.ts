/** Record types (04). Kept free of zod so the web entry bundle can use it. */
export const RECORD_TYPES = ['prescription', 'test_report', 'bill', 'pharmacy_entry', 'vaccination', 'other'] as const
export type RecordType = (typeof RECORD_TYPES)[number]
