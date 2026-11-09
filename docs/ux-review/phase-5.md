# UX review — phase 5 (Health tracking)

Screens: `e2e/ux-shots/phase-5/` (member Overview / Medicines / Tests / Vaccines / Spending, lab trend with a selected point and the table view, Spending page, Doctors & hospitals, Home with one member selected). The builder reviewed them, and so did a fresh subagent against 02 §10. Shots were taken again after the fixes; the tests list and trend shots now cover the full page.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | blocking (builder) | member vaccines/medicines 360 | Row text squeezed to one character per line (flex-wrap + `flex-1` basis 0) | Text full width, actions on the next line — fixed |
| 2 | blocking | member tests 320 | Test names broke mid-word beside sparkline and value | Name on its own line; value, flag, sparkline, date below — fixed |
| 3 | major | lab-trend bn | Test name in English | Localised canonical name (abbreviations stay as printed) — fixed |
| 4 | major | lab-trend | "৭ %" instead of "৭.০ %" | Values shown as reported when not converted — fixed |
| 5 | major | lab-trend point | Point card opened behind the bottom nav | Card scrolls into view with bottom room — fixed |
| 6 | major | lab-trend | Raw axis numbers, band edges unlabelled, tick touching the first point | Rounded labels, wider left margin, legend shows the range values, stronger band in dark mode — fixed |
| 7 | major | member tabs | Active tab off-screen | Active tab scrolled into view — fixed |
| 8 | major | spending | Month labels truncated ("জু…") | Short labels, every other month when crowded, no truncation — fixed |
| 9 | major | vaccines | 14 flat doses, one tap each | Grouped by visit date with one "all given on this day" action; late/due first; given visits collapsed — fixed |
| 10 | major | vaccines | Later doses "due" while dose 1 is missing | New status "আগের ডোজের পরে" — fixed |
| 11 | major | home | No Coming up / spending card | Coming up shows when there is something (tracked vaccines, follow-ups in 14 days); spending card added — fixed. Two-column desktop Home deferred (phase 9) |
| 12 | major | medicines | No Past section when empty; no reminder action | Past always shown with an empty line — fixed; "set reminder" arrives with reminders (phase 6) |
| 13 | major | overview | No name in hero; no emergency card/QR, reminders, share | Name in hero — fixed; emergency card/QR and share (phase 7), upcoming reminders (phase 6) — DECISIONS |
| 14 | minor | medicines | Action row wrapped unevenly | Actions on their own row — fixed |
| 15 | minor | spending | Sub-total repeated the selected period | Matching sub-total hidden; left-aligned — fixed |
| 16 | minor | spending/directory | No nav tab highlighted | Family highlighted — fixed |
| 17 | minor | directory | Merge prominent; rows not tappable-looking | Merge in the app-bar menu; chevrons on editable rows — fixed |
| 18 | minor | member tabs | 250 px hero repeated on every tab | Compact one-line hero outside Overview — fixed |
| 19 | minor | bn copy | Several literal phrases | Reworded (খাওয়া বন্ধ করেছি, প্রেসক্রিপশন দেখুন, সরকারি টিকাসূচি (ইপিআই) দেখান, দেরি হয়েছে, আসছে, # বার দেখিয়েছেন, একই নাম মিলিয়ে দিন, দাবি করা বাকি, ফেরত পেয়েছেন) — fixed |
| 20 | minor | spending bn | Episode title "Dengue, Aug 2026" in English | Deferred (phase 9 copy pass: localised auto-titles) |
| 21 | minor | en | Slashed zero | Deferred (phase 9 typography, listed) |
| 22 | minor | overview | Two heading styles | Deferred (phase 9) |
| 23 | minor | home | Facility repeated in title and subtitle | Deferred (phase 9, listed in phase 2) |

Open blocking/major: none (items 11–13 partly belong to phases 6, 7 and 9 and are recorded).
