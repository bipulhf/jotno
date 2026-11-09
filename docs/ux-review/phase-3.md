# UX review — phase 3 (AI extraction & review)

Screens: `e2e/ux-shots/phase-3/` (review inbox, review screen for prescription / keyboard-open at 320 and 360 / lab / allergy / name mismatch / couldn't read / after confirm, Home to-review). The builder reviewed them, and so did a fresh subagent against 02 §10. Shots were taken again after the fixes.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | major | review-screen failed | "Confirm details" offered when nothing was read; title unchanged | Title "পড়া যায়নি"; primary "তথ্য সেভ করুন"; manual-fill hint — fixed |
| 2 | major | review-screen failed 320 | Retry/keep-file buttons wrapped; non-spec name | Full-width stacked buttons; "Save without details" wording — fixed |
| 3 | major | prescription, keyboard | Unmatched medicine showed the whole written line (dose, duration) in the name; no "not in list" note | Parsed name + strength in the field; "As written: …" hint; "not found in the medicine list" note + reason badge — fixed (textarea not adopted: the field is a combobox) |
| 4 | major | lab | Tall 5-input card per test; no high/low flag | Compact rows (name · value unit · flag pill) that expand to edit — fixed |
| 5 | major | after-confirm (lab) | Referring doctor saved without being shown | "যে ডাক্তার পাঠিয়েছেন" field on the lab form — fixed |
| 6 | major | chips, dose slots | Selected state too faint | Solid primary fill, on-primary text, ✓ icon (`aria-pressed` already set) — fixed app-wide |
| 7 | major | please-check | No reason; flagged cards had no ⚠ | Reason after each item ("তারিখ অস্পষ্ট", "নাম বা ডোজ অস্পষ্ট", "ওষুধের তালিকায় মেলেনি"…); ⚠ reason line on flagged medicine cards — fixed |
| 8 | major | lab / name mismatch | Couldn't fix the member in one tap | When the name on the paper matches a member: "{name}-এর নামে রাখুন"; banner hides once resolved — fixed (banner and member card not merged) |
| 9 | major | home to-review | No "Review now" button; text squeezed by thumbnails | "এখনই দেখুন" button; smaller thumbnails — fixed |
| 10 | minor | bn copy | Mixed terms (দেখে নিন / যাচাই / মিলিয়ে নিন), literal phrases | "মিলিয়ে দেখা" family of terms; specialty, meal timing, ongoing, normal range, follow-up, advised tests reworded; quotes removed from member names — fixed |
| 11 | minor | follow-up field | No unit | Hint "দিনের সংখ্যা, যেমন ৭" — fixed |
| 12 | minor | desktop confirm | Looked non-sticky in a full-page capture | It is the sticky bar (capture artefact); no change |
| 13 | minor | medicine cards | All titled "ওষুধ" | Deferred (phase 9) |
| 14 | minor | dose chips vs pattern field | Two inputs for one thing | They stay in sync (chips write the pattern); no change |
| 15 | minor | inbox failed row | Only delete, no retry, no chevrons | Deferred (phase 9) |
| 16 | minor | failed message | Doesn't say why | Deferred: the fake/live extractor gives no reason yet (phase 9 copy pass) |
| 17 | minor | 768 review | Narrow form under full-width image | Deferred (phase 9 tablet pass) |
| 18 | minor | stacked banners | First field far down | Deferred (phase 9) |
| 19 | minor | slashed zero | "2Ø" | Deferred (phase 9 typography, already listed) |

Open blocking/major: none.
