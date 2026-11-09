# UX review — phase 1 (accounts, onboarding, family, member, settings)

Screens: `e2e/ux-shots/phase-1/` (260 shots). Reviewed by the builder (360 bn/en, 320, 768, 1366) and a fresh subagent against 02 §10.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | blocking | `*__en__*` app screens | Logged-in shots rendered Bangla: the account language overrides the cookie | Harness sets the account language per variant; re-shot |
| 2 | blocking | change-password 360 | Sticky submit hidden under bottom nav | Bottom nav hidden on full-screen forms incl. password — fixed |
| 3 | major | auth pages 320–390 | Language toggle overlapped wordmark; page overflowed (360 → 391 px) | Fixed-width toggle (`w-[140px]!`), name hidden < 360 px, new @layout e2e check — fixed |
| 4 | major | home 360/320 | Greeting truncated | Removed extra flex spacer when a leading slot is used — fixed |
| 5 | major | add-member/member-edit | Native date shows mm/dd/yyyy | Localised date shown under the field once set; deferred: custom d/m/y picker (phase 9) |
| 6 | major | member, member-edit | Age-only member labelled "date of birth"; edit lost age fallback | "Age" label; age fallback in edit — fixed |
| 7 | major | family 360 | "Can log in" pill wrapped, looked disabled | Plain one-line text "Has a login" — fixed |
| 8 | major | home 1366 | Over-wide content | Max width 960 px — fixed |
| 9 | major | reset invalid | Title/CTA wrong for invalid link | New title + primary "Request a new link" — fixed |
| 10 | minor | signup errors | Generic name error | `NAME_REQUIRED` copy — fixed |
| 11 | minor | phone inputs | "+880" + "01XXX" placeholder redundancy | Deferred to phase 9 copy pass (spec keeps the adornment) |
| 12 | minor | signup | Optional-email row centred | Left-aligned — fixed |
| 13 | minor | forgot | Submit not sticky | StickyActions — fixed |
| 14 | minor | set-password | Log out indent; terms not linked | Deferred (phase 9) |
| 15 | minor | member-edit | Suggestion shown for already-added condition | Bilingual alias match — fixed |
| 16 | minor | family/member | "Spouse" shown generically | Wife/Husband by sex — fixed |
| 17 | minor | bottom nav | Add label looked active; settings had no active tab | Neutral Add label; Family active on settings — fixed |
| 18 | minor | bn copy | Literal phrasing (family-এ, লগইন দিন, এই মানুষটিকে…, দেখতে কেমন) | Rewritten; version uses Bangla digits — fixed |
| 19 | minor | invitation buttons | Unequal wrapping | Deferred (phase 9) |
| 20 | minor | onboarding | "Later" button size | Already 44 px (sm); no change |
| 21 | minor | home 320 | No hint that member strip scrolls | Deferred (phase 9) |

Open blocking/major: none (5 has a working localised display; custom picker deferred).
