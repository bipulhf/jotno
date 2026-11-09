import classesJson from './drug-classes.json'

type Classes = { classes: Record<string, string[]>; allergy_aliases: Record<string, string[]> }
const DATA = classesJson as Classes

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** Split combination generics: "Amoxicillin + Clavulanic Acid" → both parts (and the whole). */
export function genericParts(generic: string): string[] {
  const whole = norm(generic)
  const parts = whole
    .split(/\s*[+/,&]\s*|\s+and\s+/)
    .map(norm)
    .filter(Boolean)
  return [...new Set([whole, ...parts])]
}

/** Classes an allergy name refers to ("Penicillin", "পেনিসিলিন", "sulfa"), or a direct generic. */
function allergyTargets(allergy: string): { classes: string[]; direct: string } {
  const a = norm(allergy)
  const classes = Object.entries(DATA.allergy_aliases)
    .filter(([cls, aliases]) => cls === a || aliases.map(norm).includes(a))
    .map(([cls]) => cls)
  return { classes, direct: a }
}

export type AllergyHit = { allergy: string; medicine: string; via: 'direct' | 'class'; className?: string }

/**
 * Compare medicines (generic + raw text) against member allergies, directly and via drug classes (05 §1.5.5).
 * e.g. allergy "Penicillin" + generic "Amoxicillin" → hit via class "penicillin".
 */
export function checkAllergies(
  allergies: { name: string }[],
  medicines: { label: string; generic: string | null; rawText: string }[],
): AllergyHit[] {
  const hits: AllergyHit[] = []
  for (const al of allergies) {
    const { classes, direct } = allergyTargets(al.name)
    for (const m of medicines) {
      const generics = m.generic ? genericParts(m.generic) : []
      const raw = norm(m.rawText)
      if (generics.includes(direct) || (direct.length > 3 && raw.includes(direct))) {
        hits.push({ allergy: al.name, medicine: m.label, via: 'direct' })
        continue
      }
      // allergy named after a drug that belongs to a class → same-class drugs warn too
      const memberOf = Object.entries(DATA.classes)
        .filter(([, list]) => list.map(norm).includes(direct))
        .map(([c]) => c)
      for (const cls of [...classes, ...memberOf]) {
        const list = (DATA.classes[cls] ?? []).map(norm)
        if (generics.some((g) => list.includes(g)) || list.some((g) => g.length > 4 && raw.includes(g))) {
          hits.push({ allergy: al.name, medicine: m.label, via: 'class', className: cls })
          break
        }
      }
    }
  }
  return hits
}
