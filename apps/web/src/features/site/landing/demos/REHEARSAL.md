# Rehearsal: landing demos

Gold: `hero-demo`/`phone-touch` (scan), `ai-chat` (ask), `chart-scrub` (trend), `phones` lock screen (remind). Kept their stage sizes, crop rules and beat structure; replaced look and content with Jotno's tokens, screens and Bangla copy.

Beats

- Scan (hero, once): paper and review screen open empty → each paper line is marked as its field fills (doctor, two medicines, follow-up) → status "read" → tap confirm → "saved to Abbu's file". Poster: the saved state.
- Ask (once): question typed → sent → "gathering test results" → answer streams → two source chips. Poster: answered.
- Trend (loop ~14 s): pointer runs the line, headline value/date/flag follow, holds on the in-range point, leaves, headline returns to the latest. Poster: the in-range point.
- Remind (loop ~11 s): conveyor of four Jotno notifications, three in view; the stack equals the opening after four arrivals.

Captured: 1366 and 390 (`/dev/demos?d=<name>`), light; dark checked on the full page at 1366 and 390; reduced-motion posters for all four.
Gate: `rehearsal passed` for all four demos at 1366 and 390 (film.mjs --gate).
Film lines left: scan "near aligned" (status pill vs. title, an overlay on the photo); remind notification time at ~8.7 px at 390 (true iOS size, kit geometry); trend 14 px flag icon on a half pixel. `data-crop` on the scan photo frame marks a deliberate crop of the paper photo.
Review: fresh-eye review fixed: family row overflow, dark blocks staying dark, hero band under the site bar, phone status bar in dark mode, log-in link on phones, section heads. Not taken: fewer Ask history placeholders (would leave an empty pane before the question lands), recolouring dark pastels (design tokens, out of scope), dropping emoji from notifications (the app's real push titles carry them), footer issues (outside the landing).
Not checked: 320 and 768 px demo films; Safari rendering of the demos (only the page-level e2e ran in WebKit); touch input on a real device.
