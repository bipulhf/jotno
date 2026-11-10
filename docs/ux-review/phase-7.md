# UX review — phase 7 (Sharing, emergency, offline, app lock)

Screens: `e2e/ux-shots/phase-7/`: member Overview with the share/emergency actions, share flow (records, summary, link), Shares list, public share `/s/:token` and its expired page, emergency card (view, edit, QR on/off), public `/e/:token` and its gone page, Settings → App lock (off, on, choose PIN) and the lock screen. The builder reviewed them, and so did a fresh subagent against 02 §10. After the fixes the shots were taken again; the Shares list now shows active, expired and turned-off links, and the lock settings are captured with the lock on.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | major | member care 320 | Lab names broke mid-word beside the value and flag | Name on its own line; date, value and flag below — fixed |
| 2 | major | share-public | The same lab value shown twice; "ref –200" | Lines use the test name as printed (two rows stay two rows); ranges read "< 200" / "> 40" / "4–5.6" — fixed |
| 3 | major | share-public | Summary strength "—" while the scan says 50 mg; findings "Not recorded" while old high lipids are listed | Strength read from the printed line when not split out — fixed. Findings cover the last 12 months as 05 §7 says; the older report is still listed below — no change |
| 4 | major | share-public 320 | ISO dates wrapping in the summary table | Dates written "20 Oct 2026" — fixed |
| 5 | major | share summary 320/360 | Selected expiry chip wrapped | Chips don't wrap — fixed |
| 6 | major | share link 320 | "কপি করুন" wrapped | "কপি" — fixed |
| 7 | major | share 320 en | "Summ…" truncated | Below 400 px only the current step shows its label — fixed |
| 8 | major | emergency qr | Bottom nav and FAB covered the last actions | QR screen is full-screen (no nav) — fixed |
| 9 | major | emergency-public 320 | Bangla and English jammed into one wrapping line; "Age ৬৬" | Each language on its own line with its own digits (both catalogs carry `emergency.card.bn/en`) — fixed |
| 10 | major | emergency | Allergy severity missing | "গুরুতর · Severe" pill on moderate/severe allergies — fixed |
| 11 | major | emergency-public en | Contact relation only in Bangla | Deferred (phase 9): relation is free text the family types; a relation picker with bilingual labels is listed |
| 12 | major (bn) | emergency qr/edit | "ফোনের আলো", "নামান", disclaimer wording | "স্ক্রিনের উজ্জ্বলতা", "ডাউনলোড করুন", "তথ্য পরিবারের দেওয়া; এখনকার অবস্থা না-ও হতে পারে।", "বিপদে পড়লে অন্যরা যাঁদের ফোন করবেন" — fixed |
| 13 | major (process) | settings lock, shares | Lock-on state and expired/revoked links not captured | Shots added (`settings__lock-on`, seeded old links). Biometric button can't be captured headless (no platform authenticator) — no change |
| 14 | minor | emergency | Section labels ~12 px | 14 px — fixed |
| 15 | minor | emergency | Mixed digits | Per-language digits on the card — fixed; phone formatting kept as typed |
| 16 | minor | share-public | Footer wording; "open until" lower case | Reworded; "Open until" — fixed |
| 17 | minor | shares | Unlabelled creator; "০ বার খোলা" | "বানিয়েছেন …", "এখনো খোলা হয়নি" — fixed |
| 18 | minor | emergency qr | "public QR" vs "emergency QR"; rotate gives no warning | One name; a line under "Change QR" says old QRs stop working — fixed |
| 19 | minor | share records | No episode chips | Shown when the member has illnesses (Abbu has none in this seed) — no change |
| 20 | minor | share-public | Doctor repeated in title and subtitle | Subtitle drops what the title already says — fixed |
| 21 | minor | member care | "চালু ১টি" orphaned | Count on its own muted line — fixed |
| 22 | minor | lock dark | PIN keys low contrast | 1 px border on keys — fixed |
| 23 | minor | gone page | Nothing to do next | "জরুরি প্রয়োজনে ৯৯৯-এ কল করুন · Call 999" button — fixed; 1366 header alignment deferred (phase 9) |

Also found while testing: on the fifth wrong PIN the lock screen briefly unlocked before signing out — fixed (the lock never lifts on lock-out).

Lighthouse (mobile, median of 3): `/s/:token` perf 97 · a11y 100; `/e/:token` perf 98 · a11y 100. The emergency page prints on one A4 page (checked in E2E-703).

Open blocking/major: none (item 11 deferred and listed).
