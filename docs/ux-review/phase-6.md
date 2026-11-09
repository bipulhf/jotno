# UX review — phase 6 (Reminders & push)

Screens: `e2e/ux-shots/phase-6/`: Reminders (Today, Upcoming, empty, new reminder, new medicine reminder), the record's "Set reminders?" sheet, Settings → Notifications and Home Today. The builder reviewed them, and a fresh subagent checked them against 02 §10. After the fixes the shots were taken again, now at 320/360/768 for empty, settings and home. Headless Chrome reports notification permission as "denied", so every shot shows the amber "blocked" notice.

| # | Severity | Screenshot | Issue | Fix |
|---|---|---|---|---|
| 1 | major | reminders 320 | Time column, avatar and menu left the title about 80 px, so words broke mid-word | Row puts time and patient on top, the title gets its own full-width line, meta below — fixed |
| 2 | major | reminders upcoming | The date sat inside a 3–5 line meta line, with the year | Upcoming grouped under day headings ("আগামীকাল", weekday + day month) — fixed |
| 3 | major | reminders, home today | Patient shown only as an initial (Abbu and Ammu both "A") | Patient name next to the time — fixed |
| 4 | major | reminders empty | A family with no reminders saw "nothing left for today", three segments and a button outside the card | "এখনো কোনো রিমাইন্ডার নেই" with the primary action inside, segments hidden — fixed |
| 5 | major | reminders new | No kind chips (02 §6.12) | Kind chips: medicine (the member's current medicines with times), doctor visit, vaccine (opens the vaccine list), something else — fixed |
| 6 | major | reminders new | The member strip had no visible label | "কার জন্য?" above it — fixed |
| 7 | major | reminders new 320 | Strip ends exactly at an avatar, so nothing hints at more | Deferred (shared MemberStrip; already listed in phase 1) |
| 8 | major | reminders new | "Set reminders" (plural) for one reminder | "রিমাইন্ডার সেভ করুন" / "Save reminder" — fixed |
| 9 | major | record set-reminders | Rows showed only "সকাল", no clock time, food timing or end | Second line: clock times · food timing · until/ongoing — fixed |
| 10 | major | set-reminders | Recipient selection shown only by a thin ring | Check badge on selected avatars, unselected ones dimmed — fixed |
| 11 | major | set-reminders 320 en | "Set reminders" wrapped inside the button | Footer columns 2:3 — fixed |
| 12 | major | settings | Test notification enabled while blocked; small button | Disabled unless permission is granted, with a reason line; full-size buttons — fixed |
| 13 | major (bn) | reminders | "বন্ধ" meant paused, blocked and off | Paused is now "থামানো" / "থামিয়ে রাখুন" / "রিমাইন্ডার থামানো হলো"; "বন্ধ" only for notifications — fixed |
| 14 | major | home today, reminders | A past 2:00 PM still listed under Today while the greeting said evening | Not a bug: rows show the next occurrence, which is always in the future. The screenshot's browser clock is real time while the server clock is frozen. The list now takes "today" from the server, so the split no longer depends on the phone's clock — fixed |
| 15 | major (process) | settings, home today, empty | Shots only at 360 | Shots added at 320 and 768 — fixed |
| 16 | minor | reminders | Custom kind labelled "রিমাইন্ডার" inside a reminders list | No kind label for custom reminders — fixed |
| 17 | minor | reminders | "New reminder" styled as a secondary button | Primary — fixed |
| 18 | minor | settings | Header status and amber notice say the same thing | Deferred (phase 9) |
| 19 | minor (bn) | settings | Literal phrasing | "কোন কোন বিষয়ে নোটিফিকেশন পাবেন", "দেখে নেওয়ার মতো নতুন ডকুমেন্ট", "একটা টেস্ট নোটিফিকেশন পাঠান", "যত্ন অ্যাপের নোটিফিকেশন" — fixed |
| 20 | minor (bn) | reminders, settings | Follow-up named in two different ways | "ডাক্তার দেখানো" everywhere — fixed |
| 21 | minor | new reminder bn | Native time input shows Latin "09:00 AM" | Bangla clock time shown as a hint under the field — fixed; native input display deferred with the phase-1 date picker item |
| 22 | minor | new reminder | Repeat chips wrap unevenly | 2×2 grid — fixed |
| 23 | minor | reminders 768/1366 | Rail highlighted nothing | Family highlighted on the rail for reminders, spending and directory — fixed |
| 24 | minor | avatars | Initials look small and faint in dark mode | Deferred (shared MemberAvatar, phase 9) |
| 25 | minor | home today | Rows don't look tappable | Deferred (phase 9): rows are information; "সব রিমাইন্ডার" is the action |

Also fixed during review: Home "Today" showed every member's reminders when one member was selected.

Open blocking/major: none (item 7 deferred with its phase-1 twin).
