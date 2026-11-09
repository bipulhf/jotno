# UX review — phase 0 (design system, app shell, landing placeholder)

Screens: `e2e/ux-shots/phase-0/` (64 shots: dev-ui default/sheet/typed-confirm (keyboard open), landing, app-shell default/add-sheet, not-found; 320/360/390/768/1366, bn/en, light + dark at 360).
Reviewed by the builder (360 bn/en light+dark, 768, 1366, keyboard-open sheet) and by a fresh subagent against 02 §10.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | major | dev-ui 360 bn | PIN pad zero looked Latin (Anek Bangla ০ glyph) | Keys use body font (Noto Sans Bengali ০) — fixed |
| 2 | major | app-shell 360/320 | Raised Add button had no visible label | Label under the circle — fixed |
| 3 | major | app-shell 768 | Rail Add button icon-only | Icon + label tile — fixed |
| 4 | major | dev-ui 360 en dark | Selected segment hard to see in dark | 2-px primary ring on selected segment — fixed |
| 5 | major | dev-ui 360 | Choice chips 42 px tall | min-height 48 px — fixed |
| 6 | minor | dev-ui 360 | PIN keys had no shape; disabled backspace low contrast | Faint key background; disabled uses ink-3 — fixed |
| 7 | minor | landing 320 bn | Em dash wrapped to line start | Non-breaking space before every " — " in catalogs — fixed |
| 8 | minor | add-sheet 360 bn | Single-word last lines in descriptions | Shorter copy — fixed |
| 9 | minor | dev-ui | Phone error example on a "Name" field | Demo uses PhoneField — fixed |
| 10 | minor | dev-ui | Phone placeholder looked monospace | Removed tabular figures from phone input — fixed |
| 11 | minor | typed-confirm dark | Disabled destructive button looked broken; demo used typed confirm for a record | Neutral disabled style for all buttons; demo copy now "Remove profile" — fixed |
| 12 | minor | dev-ui | Double frame around list group | Outer card removed — fixed |
| 13 | minor | app-shell bn | Bangla nav labels at 13 px | `nav-label` utility: 14 px for `:lang(bn)` — fixed |
| 14 | minor | dev-ui 1366 | App bar title not aligned with centred content column | Deferred to phase 9 (desktop polish) |
| 15 | minor | add-sheet 360 | Little bottom room under last sheet row | Sheet body padding 24 px + safe area — fixed |

Open blocking/major: none.
