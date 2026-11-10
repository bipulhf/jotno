# UX review — phase 9 (final, every screen)

Screens: `e2e/ux-shots/phase-9/` — all 126 screen groups (954 shots: 320/360/390/768/1366 px, Bangla and English, light and dark). A fresh subagent reviewed every group against 02 §10 for release; the builder checked the flagged shots. No `⟦key⟧` strings, no blocking issues.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | major | ask chat-keyboard | Bottom nav visible with the composer focused | No change: the screenshot harness shrinks the whole viewport to fake the keyboard; on Android/iOS only the visual viewport shrinks and the nav steps aside (`useKeyboardInset`, E2E-402 covers it). Hiding on focus alone would also hide the nav after typing on desktop-width phones in landscape |
| 2 | major | ask chat-history 320/360 | Answer table cut at the right edge with only a faint fade | A visible "swipe sideways" line under tables that continue; the table stays a real table (E2E-4xx checks it) — fixed |
| 3 | major | settings 320 | Reminder time inputs cut off | One column below 360 px — fixed |
| 4 | major | settings 320 | Email status wrapped around the address | Address and status on their own line under the label — fixed |
| 5 | major | admin 360 | Active section scrolled out of the tab row | Tab row scrolls the current section to the centre (set directly, after layout) — fixed |
| 6 | major | share-public 320 | Summary table columns cut | Below 480 px each table row is a small card — fixed |
| 7 | minor | review en | Reason chips in lower case | Sentence case — fixed |
| 8 | minor | home 768 rail | "যোগ করুন" tight | Deferred (listed since phase 2) |
| 9 | minor | settings/reminders bn | Native time inputs show Latin digits | Deferred (Bangla helper under the field; native picker display, listed) |
| 10 | minor | lab-trend point | Value label near the marker | Deferred |
| 11 | minor | records/home | Lab name in title and subtitle | Deferred (listed since phase 2) |
| 12 | minor | plan-pay | Amount below the form | Deferred |
| 13 | minor | admin drugs bn | Raw dosage form values | Deferred (admin is staff-facing) |
| 14 | minor | records 1366 | Narrow list pane | Deferred |
| 15 | minor | sessions/settings shots | Harness: sessions accumulate between captures; notifications shot doesn't scroll | Harness only — no change |
| 16 | minor | admin families | Platform admin's own family listed | Deferred (it is a real family) |

Open blocking/major: none (item 1 is a screenshot-harness artifact, explained above).
