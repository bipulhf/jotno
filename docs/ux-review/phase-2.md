# UX review — phase 2 (records core: capture, upload, records, detail, manual entry, illnesses)

Screens: `e2e/ux-shots/phase-2/` (204 shots; the capture, records, record, add and review sets were shot again after the fixes). The builder reviewed them (360 bn/en light/dark, 320, 768, 1366), and so did a fresh subagent against 02 §10.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | blocking | records timeline 360/320 | Bottom nav missing: the type-chip `<fieldset>` kept its min-content width, so the layout viewport widened and pushed the fixed nav off-screen | `min-w-0` on the fieldset — fixed |
| 2 | blocking | record fullscreen 360 | Bottom nav showed over the full-screen viewer (the transformed pull-to-refresh ancestor trapped `fixed`) | Full-screen viewer is portalled to `body` — fixed |
| 3 | major | capture crop | The shadow overlay dimmed the toolbar and title. "Use page" looked disabled. Enhance had no visible on state | Shadow clipped to the image. `cn` doesn't merge classes, so text colours are now set per button. Enhance pressed = white chip — fixed |
| 4 | major | capture crop 360/320 | Crop frame larger than the picture (black bands inside the crop) | Frame size measured from the area (ResizeObserver, rotation-aware) — fixed |
| 5 | major | add-pharmacy/vaccine, records filtered | Selected member scrolled out of the strip | Strip centres the selected member on open — fixed |
| 6 | major | records illnesses | Illness card showed an avatar only; "A" initials ambiguous | Member name on the card — fixed (two-letter initials not adopted: 02 uses initials + colour + name) |
| 7 | major | record test-report 320 bn | Meta row broke the name mid-word | Row wraps between items, items `nowrap` — fixed |
| 8 | major | add-pharmacy autocomplete with keyboard | Sticky save bar covered suggestions | Field scrolls to the top on open; list height fits the visual viewport above the bar — fixed (3 options visible) |
| 9 | major | records/record 1366 | One stretched column; image unreadable | Records list \| detail panes (`?selected=`), detail page viewer \| fields with a full-height sticky viewer, new @desktop e2e — fixed |
| 10 | major | bn copy | "দেখানোর বিবরণ", "এইচবিএওয়ানসি", "পরিষ্কার", inconsistent claim wording | "ডাক্তার দেখানোর বিবরণ"; test names as printed on reports (HbA1c); "স্পষ্ট করুন"; claim set "দাবি করা হবে না / যাবে / হয়েছে" — fixed |
| 11 | minor | records bn month header | "নভেম্বর২০২৬": Anek Bangla's space glyph is very narrow | `word-spacing: .12em` on heading-font text — fixed |
| 12 | minor | add-manual dose pattern en | Bangla digits in English UI | Digits localised on blur — fixed |
| 13 | minor | review empty | No primary action; dismissive copy | "ডকুমেন্ট স্ক্যান করুন" + new title — fixed |
| 14 | minor | add-vaccine | Missing "For whom?" label | Added — fixed |
| 15 | minor | records 768 bn | Rail "যোগ করুন" tight | Deferred (phase 9): label is the accessible name used across the app; needs a rail-only layout fix |
| 16 | minor | crop bn | Tool labels wrap unevenly | Kept "পাতাটি নিন" (2 lines fit the 56 px tool); revisit in the phase-9 copy pass |
| 17 | minor | settings usage dark | Storage track nearly invisible | Stronger track + 6 px minimum fill — fixed |
| 18 | minor | record-edit | "চলবে (শেষ নেই)" cramped beside days | Own row — fixed |
| 19 | minor | record titles | Facility repeated in title and meta line | Deferred (phase 9 copy pass; phase 3 titles come from extraction) |
| 20 | minor | ecg | Summary repeats result text | Deferred (phase 9) |
| 21 | minor | numbers | Atkinson's slashed zero in dates/amounts looks technical | Deferred: font choice per 02 §2.3; revisit in the phase-9 typography pass |
| 22 | minor | capture pages | Remove/drag icons look 28 px | Hit areas are 44 px (visual dot smaller); no change |
| 23 | minor | illness chip | 30 px chip | Not tappable (label); no change |
| 24 | minor | date inputs | mm/dd in test browser | Same as phase-1 #5 (localised display beside field) |
| 25 | minor | prescription detail | No "Set reminders" action | Phase 6 |

Open blocking/major: none.
