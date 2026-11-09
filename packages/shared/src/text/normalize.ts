/** Normalised person/facility name for de-duplication: lowercase, titles stripped, punctuation collapsed. */
export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(prof|dr|doctor|assoc|asst|mr|mrs|ms)\.?\s+/g, '')
    .replace(/(অধ্যাপক|অধ্যাঃ|ডাঃ|ডা\.|ডাক্তার)\s*/g, '')
    .replace(/[.,'"()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
