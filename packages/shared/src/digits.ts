const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const

/** Convert Bangla digits (০-৯) to Latin digits (0-9). Other characters are kept. */
export function toLatinDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
}

/** Convert Latin digits (0-9) to Bangla digits (০-৯). Other characters are kept. */
export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)] ?? d)
}

export function localizeDigits(input: string | number, locale: 'bn' | 'en'): string {
  return locale === 'bn' ? toBanglaDigits(input) : toLatinDigits(String(input))
}
