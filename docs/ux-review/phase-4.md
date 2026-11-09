# UX review — phase 4 (Search & Ask)

Screens: `e2e/ux-shots/phase-4/` (Results empty / with results / date filter sheet; Chat empty / saved Bangla answer with list, table, chart / keyboard open at 320 and 360 / threads / citation sheet / limit sheet). The builder reviewed them, and so did a fresh subagent against 02 §10. Shots were taken again after the fixes.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | major (builder) | chat-history 320/360 | Citation chips mid-sentence broke the paragraph into fragments | Inline [n] markers; chips at the end of the paragraph — fixed |
| 2 | major | chat-history 768/1366 | Chart text scaled with the SVG (22–26 px), chart ~400 px tall | Drawn at measured pixel width, 180 px tall, 12 px labels — fixed |
| 3 | major | chat-empty 320/360/1366 | Composer floated mid-screen on short chats | Chat column fills the viewport; composer at the bottom — fixed |
| 4 | major | chat-keyboard | Bottom nav and Add button stayed above the keyboard | Nav hides while the keyboard is open (all screens) — fixed |
| 5 | major | chat-history | Table's last column hidden without a hint | Edge fade while more columns exist; header cells wrap — fixed |
| 6 | major | chat-history | Same chips repeated per block; labels truncated at the date | Chip only where first cited; label "n. member · date"; wraps to two lines — fixed |
| 7 | major | citation-sheet | Range in another unit than the value (3.89–6.11 next to 140 mg/dL) | Ranges stored as printed, shown with their unit; chart scales the band — fixed (DECISIONS) |
| 8 | major | citation-sheet | Truncated title, no close, no way forward | Sheet title = type · date, ✕ close, sticky "পুরো রেকর্ড দেখুন" — fixed |
| 9 | minor | builder | Native search "×" duplicated the clear button | Native cancel button hidden — fixed |
| 10 | minor | chat-history | Chart lacked latest value and band legend | Last value labelled; "রিপোর্টে লেখা স্বাভাবিক সীমা" legend — fixed |
| 11 | minor | chat-history | Safety line looked like body text | Small muted note with an info icon — fixed |
| 12 | minor | all | Chat/Results switch looked inverted | Selected segment is solid teal (all segmented controls) — fixed |
| 13 | minor | results | Filter buttons didn't read as pickers; weak highlight | Chevrons + count; stronger highlight — fixed |
| 14 | minor | limit | "this month" said twice | Meter label "AI প্রশ্ন" — fixed |
| 15 | minor | chat | No direct new chat on mobile | "নতুন চ্যাট" icon next to history when a thread is open — fixed |
| 16 | minor | limit bn | Fake answer to "napa" in English | Fake model follows the app language for bare words — fixed |
| 17 | minor | bn copy | "সর্বশেষ", disclaimer ("যত্ন ডাক্তার নয়"), limit wording, "সময়" | Reworded ("শেষ", "শেষবার", disclaimer, ‘খুঁজুন’ ট্যাবে, "তারিখ") — fixed |
| 18 | minor | results | Snippet repeats the title for pharmacy entries; no count | Deferred (phase 9) |
| 19 | minor | results-empty | Dashed empty-state border reads like a drop zone | Deferred (phase 9, shared EmptyState) |
| 20 | minor | threads | Selected-row highlight edges; no search icon | Deferred (phase 9) |
| 21 | minor | citation-sheet | "Ammu ·" dot wraps alone | Deferred (phase 9) |
| 22 | minor | chat | Thread title not in the app bar | Deferred (phase 9) |
| 23 | minor | chat | Composer placeholder-only label | Has an accessible label; chat pattern kept (DECISIONS) |

Open blocking/major: none.
