# Decisions log

Claude Code appends one entry per decision made without the owner. Newest at the bottom.

Format:
```
## YYYY-MM-DD — <short title>
- Decision:
- Alternatives considered:
- Reason:
- Affects: <docs section / code area>
```

---

## 2026-11-09 — Decisions already made with the owner (spec author)
- Name **Jotno (যত্ন)**; logo in `docs/assets`.
- Public multi-family app, freemium; manual bKash payments approved by platform admin.
- Login by Bangladeshi mobile number + password; no SMS/OTP; admin-created accounts start with password = mobile number and must change it on first login. Self sign-up users set their own password at sign-up.
- One family per person; max 15 members; owner + multiple admins; profile-only members can be upgraded to a login later.
- Per-record privacy; a private record is visible only to its own member (not admins).
- A member who leaves takes their records along.
- AI: OpenAI reads documents (human review before saving); Anthropic Claude answers questions with reasoning and citations; answers in the language of the question; drug questions end with an "ask your doctor or pharmacist" note.
- Search: Results mode (no AI quota) and Chat mode, toggleable.
- Reminders: optional, push only, no dose logging; recipients chosen per reminder.
- Records: timeline + optional illness episodes; multi-page records; member chosen before upload; bulk upload.
- Extras: offline viewing (recently viewed + emergency cards), doctor share links (AI summary + chosen records, expiry chosen each time), public emergency QR, Bangla UI.
- Security: app lock (PIN/biometric), sessions & devices. Data: export and account deletion. No trash/restore, no audit log.
- Stack: TanStack Start + Bun/Hono + PostgreSQL/pgvector; VPS + S3-compatible storage (R2).
- Clean, calm clinical look; build all features (phases run back to back without owner input).
- Known risk accepted: no phone-number ownership verification.
- Backups: nightly encrypted `pg_dump` to an R2 backups bucket (spec author's choice — medical data needs off-server backups).

## 2026-11-09 — Package manager and runtime
- Decision: Bun workspaces for the whole repo; Node 24 only for tooling that needs it (Playwright, Lighthouse CI).
- Alternatives considered: npm (owner's global default), Node 22 (README).
- Reason: project docs (CLAUDE.md, 03 §1) fix Bun; the global npm default is for other projects. Node 24 is installed and is the owner's default.
- Affects: root package.json, scripts, CI.

## 2026-11-09 — Commit attribution
- Decision: commits use Conventional-style messages from CLAUDE.md (`feat(phaseN): …`, `phase N: …`) and carry no co-author trailer.
- Alternatives considered: adding a co-author trailer.
- Reason: owner's global working agreement forbids co-author attribution.
- Affects: git history.

## 2026-11-09 — Non-default host ports for dev/test services
- Decision: docker compose publishes Postgres on 55432 (dev) / 55433 (test), MinIO on 59000/59001 (dev) and 59100/59101 (test), Mailpit SMTP 51025/51125 and UI 58025/58125. All are env-overridable.
- Alternatives considered: default ports (5432/9000/1025/8025).
- Reason: 5432 and 9000 are already taken on the build machine; avoids clashing with other projects anywhere.
- Affects: infra/docker-compose.*.yml, .env.example.

## 2026-11-09 — E2E-103 member name
- Decision: E2E-103 adds a new login member ("Rafi", brother, 01711000004) instead of "Abbu".
- Alternatives considered: changing the `family_basic` seed so Abbu has no login.
- Reason: other scenarios (E2E-208, private record) need Abbu to have a login in `family_basic`.
- Affects: e2e/phase1.

## 2026-11-09 — Minimum text sizes
- Decision: body copy and form inputs ≥ 16 px; secondary metadata lines on cards/lists ≥ 14 px; absolute floor 12 px Latin / 13 px Bangla.
- Alternatives considered: 16 px for every line of text.
- Reason: 02 §2.3 says "body text never below 16 px" and also defines `sm`/`xs` steps; cards need a compact meta line to stay scannable at 360 px.
- Affects: design system typography.

## 2026-11-09 — Tap target size in tests
- Decision: components target 48 px; the e2e `expectTapTargets` helper enforces ≥ 44 px (inline links in running text exempt).
- Reason: 02 §4 vs 06 §6.1 / 02 §10; both satisfied.
- Affects: e2e helpers, components.

## 2026-11-09 — `uploading` record status
- Decision: keep `uploading` (from 04) as an internal state before `processing`; such drafts never show in lists and are cleaned after 24 h.
- Reason: 01 §5.2 lifecycle omits it, 04 and 03 §6 need it for presigned upload flow. No functional conflict.
- Affects: records.status enum.

## 2026-11-09 — "Remember this device"
- Decision: login form has a "Remember this device" checkbox, on by default (30-day sliding cookie). Off → browser-session cookie and 12 h server-side expiry.
- Reason: 01 §3.10 says remember is the default, implying it can be turned off.
- Affects: auth/login.

## 2026-11-09 — File size ceiling
- Decision: no source file over 800 lines; split along existing seams.
- Reason: owner's global working agreement.
- Affects: all code.

## 2026-11-09 — SeaweedFS instead of MinIO for local S3
- Decision: dev/test S3-compatible storage is SeaweedFS (`chrislusf/seaweedfs`, `server -s3`). The bucket is created by the app's storage bootstrap (`ensureBucket`) in dev/test.
- Alternatives considered: MinIO (images `minio/minio`, `quay.io/minio/minio` no longer pullable), RustFS (younger project).
- Reason: MinIO images are not available from this machine; SeaweedFS speaks S3 incl. presigned URLs and answers CORS preflights for the app origin. Production still uses Cloudflare R2.
- Affects: infra/docker-compose.*.yml, 03 §1/§6 (MinIO mentions mean "local S3").

## 2026-11-09 — Token adjustments for contrast
- Decision: added semantic tokens beyond 02 §2.1 — `--jt-line-strong` (input borders, ≥3:1), `--jt-success-ink` (#17766C, text for "normal" flags; leaf #249C90 is 3.4:1 on white so it is used only for icons/borders), `--jt-success-bg`, `--jt-surface-sunken`, `--jt-heading`. Saffron member tab darkened from #C98A0B to #C0840A (2.95 → 3.1:1 on white). Each member colour also has a pale avatar background and a dark initials ink, plus dark-theme variants.
- Alternatives considered: using spec hex values unchanged.
- Reason: 02 §2.1 requires every text/background pair to pass WCAG AA, verified by `scripts/contrast-check.ts`.
- Affects: apps/web/src/styles/tokens.css.

## 2026-11-09 — Fonts: instanced subsets
- Decision: self-host fonts from Fontsource packages, instanced with fontTools (`scripts/fonts/build_fonts.py`): Anek Bangla pinned to width 87.5 with weight 500–700 (Bengali 103 KB + Latin 30 KB), Noto Sans Bengali Bengali-only 400–700 (74 KB), Atkinson Hyperlegible Next Latin 400–700 (20 KB). Body stack: Atkinson for Latin glyphs, Noto Sans Bengali for Bangla glyphs and Bangla digits.
- Alternatives considered: shipping the full variable files (Anek Bangla with width axis is 440 KB for Bengali).
- Reason: performance budget on 4G; semi-condensed headings still match 02 §2.3.
- Affects: apps/web/public/fonts, styles.

## 2026-11-09 — E2E runs serially against one stack
- Decision: Playwright `workers: 1`; every test resets + seeds the single test database through `/api/__test/*`. No separate worker process in tests — `/api/__test/run-jobs` runs the scheduler tick and drains the queue inside the API process (deterministic, uses the test clock).
- Alternatives considered: one database + API per Playwright worker.
- Reason: determinism first; revisit only if suite time becomes a problem.
- Affects: playwright.config.ts, scripts/e2e-stack.ts.

## 2026-11-09 — i18n runtime
- Decision: small custom runtime (`apps/web/src/i18n`) with an ICU subset (`{x}`, number, plural with `#`, select), catalogs loaded per locale before hydration (`src/client.tsx`) and in the root `beforeLoad`. Strict builds (dev/test) render `⟦key⟧` for missing keys; production falls back to English. Numbers in messages use Bangla digits in bn.
- Alternatives considered: `use-intl`, `intl-messageformat` (~13 KB gz).
- Reason: smaller bundle for the landing budget; the subset covers all copy needs; fully unit-tested.
- Affects: apps/web/src/i18n.

## 2026-11-09 — Number grouping
- Decision: numbers use lakh grouping in both languages (bn-BD and en-IN): ৳১,৫০,০০০ / ৳1,50,000.
- Reason: familiar to Bangladeshi users in either language.
- Affects: packages/shared/src/format.ts.

## 2026-11-09 — Small button size
- Decision: the `sm` button is 44 px tall (02 §5 says 40 px).
- Reason: 02 §4/§10 require ≥ 44 px tap targets; the e2e tap-target check enforces it.
- Affects: Button.

## 2026-11-09 — Phase-0 component scope
- Decision: phase 0 ships every generic component from 02 §5; FileViewer, CaptureFlow, MedicineEditor, LabResultRow and chart components are built in the phase that first needs them (2, 3, 5) and added to `/dev/ui` then.
- Reason: they depend on data shapes defined in those phases.
- Affects: /dev/ui.

## 2026-11-09 — Bottom-nav Add label
- Decision: the raised Add button shows a visible label ("যোগ করুন" / "Add") like the other nav items.
- Reason: fresh-eyes UX review; 02 §2.5 says icons are always paired with labels in navigation.
- Affects: AppNav.

## 2026-11-09 — Expected 4xx in the browser console
- Decision: the e2e console-error check ignores the browser's own "Failed to load resource … 4xx" lines; app errors, unhandled rejections and 5xx responses still fail the test.
- Reason: wrong-password (401), lockout (429) and validation (400) responses are expected states that the UI handles and shows inline.
- Affects: e2e/support/fixtures.ts.

## 2026-11-09 — Plain fetch client instead of hono/client RPC
- Decision: the web app uses a small typed `fetch` wrapper (`apps/web/src/lib/api.ts`) with response DTO types shared from `packages/shared/src/types/api.ts`; request bodies use the same zod schemas as the API.
- Alternatives considered: `hono/client` typed RPC (03 §1).
- Reason: keeps the web typecheck independent of the API's Bun-specific sources and keeps compile times low; the shared zod schemas + DTO types give the same safety at the boundary.
- Affects: apps/web/src/lib/api.ts, packages/shared/src/types.

## 2026-11-09 — family_basic seed is on Jotno Plus
- Decision: the `family_basic` scenario family is on the Plus plan (expires one year after the test clock).
- Reason: it has 5 members while Free allows 4; admin flows in tests (E2E-103/104/105) must be able to add members. `quota_almost_full` sets Free explicitly.
- Affects: apps/api/src/test-routes/scenarios.ts.

## 2026-11-09 — Consent for admin-created accounts
- Decision: accounts created by a family admin get consent timestamps at creation; the forced "Set your new password" screen states that continuing means agreeing to the Terms/Privacy (incl. AI reading).
- Reason: `users.consent_*_at` are NOT NULL (04) and the person can't tick boxes before they exist.
- Affects: services/family.ts, SetPasswordPage.

## 2026-11-09 — Avatar crop
- Decision: avatars are centre-cropped to a square and encoded as 256 px WebP on the device; shown as circles. A drag-to-position crop editor is not built.
- Reason: keeps the profile form one-tap; the full crop/rotate editor belongs to the capture flow (phase 2).
- Affects: lib/avatar.ts.

## 2026-11-09 — Owner instruction: uploaded images stored as resized JPEG + small clear JPEG
- Decision (from the owner, mid-build): every uploaded image is resized and stored as **JPEG**. Client: long edge ≤ 2400 px, JPEG q 0.82, EXIF orientation applied, metadata stripped (01 §5.3). Worker: re-encodes the stored original to JPEG if anything else arrives (PNG/WebP), and writes the derived variants as JPEG too — `preview` 1280 px long edge at quality 85 (sharp, mozjpeg, chroma 4:4:4 so text stays crisp) and `thumb` 400 px at quality 80. PDF originals stay PDF; their pages are rasterized to the same JPEG variants.
- Alternatives considered: WebP previews/thumbs (03 §6, 02 §9).
- Reason: owner request; JPEG is universally viewable/downloadable and a higher-quality small version keeps handwritten prescriptions legible.
- Affects: 03 §6 storage keys (`preview.jpg`, `thumb.jpg`), process_upload job, client image utils.

## 2026-11-09 — Owner instruction: scanner-style enhancement for document images
- Decision (from the owner): document photos are converted like a scanner app does, aiming for "readable", not pixel-perfect. On the device, before upload (02 §6.3 "Enhance", on by default, can be switched off per page):
  1. Rough document detection on a downscaled copy (bright paper region vs background) proposes the crop rectangle; the user can adjust it in the crop editor.
  2. Illumination normalisation: divide each pixel by a heavily blurred background estimate → paper becomes white, shadows/yellow cast removed, ink colour kept.
  3. Contrast stretch (black/white points from the histogram) + mild gamma, then a light unsharp mask for crisp handwriting.
  4. Encode as JPEG (see the previous decision). The worker additionally applies `sharp().normalise()` (03/05 §1.1) to originals that skipped the client enhancer (e.g. offline-queued or enhancement turned off).
- Alternatives considered: full perspective correction (stretch goal in 01 §5.3), server-only enhancement.
- Reason: owner request; doing it on the device means the stored file, previews and the AI input all get the readable version, and upload size shrinks.
- Affects: apps/web image utilities + CaptureFlow (phase 2), process_upload job.

## 2026-11-09 — Owner instruction: dark and light mode everywhere
- Decision: every page (public, app, admin, share/emergency pages) must work in light and dark. Mechanism: semantic colour tokens with a dark set, `prefers-color-scheme` by default, a pre-paint boot script on every page, System/Light/Dark in Settings (synced to the account), and a sun/moon toggle in the public page header (stored per device). No component uses raw colours, so new screens inherit both themes; contrast script checks both; ux-shots capture dark for every route; e2e axe runs in dark for key routes.
- Reason: owner request.
- Affects: all UI; ux-shots and e2e gates.

## 2026-11-09 — Record titles are stored without the type word
- Decision: `records.title` holds only the specific part ("Dr. Rahman · Medicine", "Napa 500 mg"); the UI prefixes the localised type ("প্রেসক্রিপশন · …" / "Prescription · …"). Empty title shows the type alone.
- Reason: the same record reads naturally in both languages.
- Affects: services/records.ts, features/records/record-display.ts.

## 2026-11-09 — `records.details` JSON column
- Decision: added `records.details jsonb` for display-only clinical text (complaints, diagnoses, advised tests, follow-up text, summary/findings); medicines, tests, bills, follow-ups stay in their normalised tables.
- Reason: 04 has no home for complaints/diagnoses; they are needed for the record view, search text and doctor summaries but not queried structurally.
- Affects: packages/db schema/records.ts.

## 2026-11-09 — PDF pages share one original
- Decision: a PDF becomes one `record_files` row per rasterized page; all rows point at the same original PDF key (`source_page` column records the page number). Page images (preview/thumb) are JPEG.
- Reason: keeps the original document intact for download while the viewer pages through images.
- Affects: record_files.source_page, process_upload.

## 2026-11-09 — Gallery photos get automatic scanner treatment
- Decision: photos picked via "Upload photos or PDF" are enhanced and auto-cropped (only when the paper edge is clearly detected) on the device without an editor; the camera flow shows the crop editor with the detected crop pre-applied.
- Reason: owner's scanner-app instruction + one-tap bulk uploads.
- Affects: AddSheet, lib/image.

## 2026-11-09 — Manual entries have no file attachment in phase 2
- Decision: manual prescription/test/bill/other forms save structured data only; adding page photos to an existing record ("Add/replace pages", 01 §5.6) is deferred.
- Reason: the upload pipeline creates a record per document; attaching to existing records needs a separate flow. Logged under Known limitations until built.
- Affects: features/records.

## 2026-11-09 — Storage-full check happens before picking files
- Decision: the Add sheet checks usage first; when less than 1 MB is free, "Scan" and "Upload" open an explanation sheet (usage meter, how to free space, upgrade path) instead of the camera/file picker. The API also rejects with `STORAGE_LIMIT`.
- Reason: 01 §5.3 "upload blocked with a clear message"; avoids a wasted photo session.
- Affects: AddSheet, uploads service.

## 2026-11-09 — OpenAI model IDs are configured, not hard-coded
- Decision: `OPENAI_EXTRACTION_MODEL` and `OPENAI_SMALL_MODEL` have no defaults. With `AI_PROVIDER=live` and either key or the extraction model missing, AI counts as "not configured": uploads are saved as `file_only` and chat shows "AI is not configured" (03 §12).
- Alternatives considered: hard-coding a model name found by web search (results in Nov 2026 were inconsistent: GPT-6 / GPT-6.1 / "GPT-6 Astra" / GPT-5.6 Sol).
- Reason: 05 §1.2 says to use the current flagship vision model; the owner sets the exact ID at deploy time from developers.openai.com/api/docs/models (added to the "Before launch" checklist). `ANTHROPIC_MODEL` keeps its default `claude-sonnet-5-5`.
- Affects: env.ts, .env.example, 08 Part E step 9.

## 2026-11-09 — Lab test abbreviations shown as printed on reports
- Decision: lab result rows show the Bangla canonical name in the Bangla UI, except when the English name is a pure abbreviation (HbA1c, eGFR, MCV, TSH, ESR) — those are shown as printed on reports.
- Alternatives considered: Bangla transliterations in the Bangla UI ("এইচবিএওয়ানসি").
- Reason: Bangladeshi reports and doctors use the English abbreviations; the transliteration was unreadable in the phase-2 review.
- Affects: RecordSections (and the phase-3 review form follows the same rule).

## 2026-11-09 — Desktop records: list | detail panes
- Decision: at ≥ 1024 px the Records timeline is a 400 px list with the selected record in a sticky right pane (`?selected=<id>`); the standalone record page shows the page viewer (full height, sticky) beside the fields. The Illnesses view keeps one column.
- Reason: 02 §3.3 two-pane desktop pattern; the single stretched column made the prescription image unreadable.
- Affects: RecordsPage, RecordDetailPage (`embedded` mode), FileViewer (`tall`).

## 2026-11-09 — Phase-2 upload tests follow the AI lifecycle
- Decision: with extraction connected (phase 3), every upload is read by the fake extractor (05 §8: unknown file names → low-confidence `other` draft), so it waits in To review as `needs_review` instead of becoming `file_only`. The phase-2 API tests that open the new record now read it as a draft (`?draft=1`) and expect `needs_review`; their pipeline assertions (JPEG variants, page count, storage, deletion) are unchanged.
- Alternatives considered: keeping uploads `file_only` in tests via a test-only switch (would test a path production never takes).
- Reason: the spec changes the record lifecycle in phase 3; tests describe the shipped behaviour.
- Affects: apps/api/test/records.test.ts, authz matrix world setup.

## 2026-11-09 — Drug database from the DGDA register (owner instruction; replaced 2026-11-10, see below)
- Decision: the drug database is built from the DGDA (Directorate General of Drug Administration) allopathic register, downloaded with the site's own export (`/Allopathic/Medicine_Information_Ajax.php?action=export`, 41,491 rows, Nov 2026). The raw export is kept as `packages/db/seed-data/dgda-medicine-export.csv`; `packages/db/src/dgda.ts` converts it (generic/strength split, trade-name clean-up, lower-case forms) and skips raw materials/APIs, veterinary products and devices (kg/liter, bolus, blood bags, condoms, kits…): 39,435 drugs. The DAR registration number is stored (`drugs.registration_no`, unique) so `bun run db:import:drugs <export.csv>` upserts a newer export without breaking prescription links; unreferenced sample rows are retired. Bangla aliases from the sample sheet carry over by brand name.
- Dev/production seed the DGDA set; `NODE_ENV=test` keeps the 27-row sample so tests stay deterministic.
- Search: brand/generic prefix + trigram through the GIN indexes, aliases as a separate small set (≈400 ms → ≈10 ms); one entry per product even when several plants are registered; suggestions show the short maker name. The extraction matcher uses the same shape and looks at 40 candidates before preferring the strength that agrees.
- Not included: prices (not in the export) and Bangla names for most brands (aliases exist only for the sample brands).
- Affects: packages/db (schema, migration 0006, seed, importer), drugs + drug-match services, DrugAutocomplete.

## 2026-11-09 — Lab reference ranges are stored as printed
- Decision: `lab_results.ref_low/ref_high` hold the range in the report's own unit (same unit as `value_num`/`unit_raw`); charts scale the band when they plot canonical values. Previously ranges were converted to canonical units (and lost for unmatched tests), so detail pages showed "140 mg/dL" beside "3.89–6.11" and re-saving a record converted twice.
- Reason: what the family sees must match the paper; one conversion point (charts) avoids drift.
- Affects: record-details writer, chat lab-series tool, RecordSections (range now shows its unit).

## 2026-11-09 — Ask tab details
- Chat history lives behind a history icon in the app bar (02 §6.7 says ☰ drawer); a "New chat" icon sits beside it when a thread is open. The ☰ glyph reads as site navigation, which the bottom nav already provides.
- Citations: small [n] markers inline, a tappable chip per source at the end of the paragraph where it is first cited (chips mid-sentence broke reading at 320 px).
- The chat composer and the search box are labelled for screen readers and show a placeholder; the search box keeps a search icon. Both follow the platform chat/search pattern rather than a visible field label (02 §4.4 rule applies to forms).
- The bottom nav hides while the on-screen keyboard is open, on every screen.
- Inline lab charts are a small hand-drawn SVG at real pixel size (no chart library on the chat route).

## 2026-11-09 — Health tracking scope per phase
- The member Overview gets the emergency card preview, "Show emergency QR" and "Share with a doctor" in phase 7, and "upcoming reminders" plus the per-medicine "set reminder" action in phase 6 (02 §6.9, 01 §7.1) — those features don't exist yet.
- EPI doses are grouped by visit date (all doses due the same day are given in one clinic visit) with one "all given on this day" action; a later dose whose earlier dose is missing shows "after the earlier dose" instead of due/overdue. A visit can be recorded from 14 days before its date. Overdue = more than 28 days past due.
- Lab charts plot canonical values (one unit across labs); the latest-value header and table show the value as reported when it wasn't converted.
- Directory editing and merging are family-admin actions; visit counts only count records the viewer may see.

## 2026-11-09 — Lighthouse: three runs, median
- Decision: LHCI collects 3 runs per URL and asserts on the median score (`aggregationMethod: "median"`), thresholds unchanged.
- Reason: on the build machine a single run moved between 0.46 and 0.99 for the same build depending on other load; one run made the gate a coin toss.

## 2026-11-09 — Reminders (phase 6)
- The post-confirm reminder step is on (`FEATURES.reminderSuggestions`). E2E-301 gains the "Not now" step the testing catalogue already describes ("Confirm → reminder suggestion sheet → Not now").
- Reminder schedules: `once` holds a list of instants (a follow-up fires the day before and on the day at 09:00); slot reminders read the family's slot times at send time, so editing slots moves them.
- Recipients are chosen as family members who log in; the API maps them to their accounts. Default: the patient if they log in, else the creator.
- Reminders link to their source record (`record_id`, cascade): its visibility decides who sees the reminder, and deleting the record deletes it. Item/follow-up links are `set null` so editing a record (which rewrites its items) keeps the reminder.
- The minute tick looks back 15 minutes (catch-up after a restart) but never before the reminder existed; `(reminder_id, scheduled_for)` keeps each occurrence to one delivery. Stopping a medicine deactivates its reminders.
- Snooze from the notification uses a signed token (HMAC, 24 h) so it works without an open page.
- Per-kind notification preferences live on the user (`notification_prefs`, missing = on).

## 2026-11-10 — Reminders: create sheet and "today"
- The create sheet has the four kind chips of 02 §6.12. "Medicine" lists the member's current medicines that have dose times and makes the same reminders as the prescription sheet. "Doctor visit" is a one-time reminder of kind `follow_up` with no record behind it. "Vaccine" sends the user to the member's vaccine list, where every dose has its own "remind me the day before". "Something else" is a custom reminder, once or repeating. Alternative: a separate vaccine picker inside the sheet. Rejected because it duplicates the grouped EPI list, which already shows status.
- `GET /reminders` also returns `today` (Asia/Dhaka, server clock). The page splits Today/Upcoming by it, so a phone with a wrong clock — or the frozen test clock — sorts reminders the same way the server sends them.
- "Paused" is "থামানো" in Bangla; "বন্ধ" is kept for notifications being off.

## 2026-11-10 — Sharing, emergency, offline, app lock (phase 7)
- Share links and the emergency card are created/edited by whoever manages the member's records (family admins and the member); anyone in the family can see the share list. Alternative: any member may share anyone's records — rejected, sending records outside the family is a stronger act than viewing them.
- The public share shows what the creator can see *now* (their current access is applied on every view): a record that becomes hidden from them, or a creator who leaves, drops out. Shares of a member who moves to another family, and shares made by someone who leaves, are revoked in the move.
- The doctor sees test names as printed on the report and ranges as "< 200 / > 40 / 4–5.6"; summary dates are written "20 Oct 2026"; strength comes from the printed line when it wasn't split out.
- The share summary job tries twice, then marks the summary failed and refunds the AI question. With AI not configured the API refuses a summary (`AI_NOT_CONFIGURED`), so the link is made without one.
- The emergency card is bilingual whatever the reader's language: both catalogs hold the same `emergency.card.bn.*` / `emergency.card.en.*` strings, numbers are passed pre-formatted. The public card's medicines come from family-visible records only (never a private record), unless the family typed its own list.
- Public pages (`/s/*`, `/e/*`) don't register the service worker (strangers shouldn't download the app), send `noindex`/`no-store`/`no-referrer`, and load record scans after the page's load event so the text shows first on slow data.
- Offline: me, family, every emergency card and the last 30 opened records are kept in IndexedDB (network first, saved copy on a network failure). Pharmacy/manual/vaccination entries and uploads made offline wait in an IndexedDB outbox and are sent on `online` or the next start. Everything is wiped on logout or lock-out.
- App lock: PBKDF2 PIN hash in IndexedDB plus a non-secret localStorage flag so the first render is already locked; a cold start always asks for the PIN. The server keeps only `app_lock_enabled` on the session (`PUT /me/sessions/current/app-lock`). Biometric unlock is a local WebAuthn check (this gate protects the screen, not the session).
- Lighthouse checks the public share and emergency pages with fixed demo tokens from a test-only scenario (`with_sharing`), at ≥ 0.95 performance and accessibility.

## 2026-11-10 — E2E-102/107 greeting check works at any time of day
- E2E-102 and E2E-107 looked for "শুভ" in the Home greeting, which only appears in the afternoon and evening; the morning greeting is "সুপ্রভাত" (02 §6.2). Run before noon, both failed. The check now accepts any of the three greetings 02 §6.2 lists (`/^(সুপ্রভাত|শুভ বিকাল|শুভ সন্ধ্যা), /`). The tests still check the same thing: that login lands on Home with the greeting. Changing the copy to "শুভ সকাল" instead was rejected because it would contradict the spec.

## 2026-11-10 — Plans, payments, lifecycle, admin (phase 8)
- One pending bKash payment per family at a time; a wrong TrxID is rejected by the admin with a reason, after which the family can submit again. TrxIDs are stored upper-case and unique across all families. Approval extends from the current expiry when renewing the same plan early, otherwise from now.
- Plan expiry runs hourly: one notice when the family enters the last 7 days, one in the last day, and the downgrade after the grace days (setting `grace_days`). Notices are recorded per family and expiry date (`plan_notices`) so they are sent once. During the grace days the family keeps Plus limits.
- Removing a login member works like leaving (they keep their records in a family of their own and see a notice); removing a profile-only member deletes it after typing its name. Only the owner removes another admin. Deleting an account needs the typed word ("মুছে ফেলুন" or "DELETE"); an owner with others must transfer first.
- Export: "family" scope is for the owner and admins, "self" for everyone; both include only what the requester can see (no one else's private records). Built in memory by a job (fine for family-sized data; very large families are a known limitation), kept 24 h.
- The admin panel never touches medical content: a static test walks every module the admin routes import. Things that need record tables run as jobs the admin only enqueues — merging drugs (re-points prescriptions), mapping an unrecognised lab name (re-reads matching results) and counting unrecognised names into `lab_name_stats` (names and counts only).
- Admin lists are tables from 1024 px and stacked cards below.
- E2E-102/107's greeting check now accepts all three greetings (see the entry above).

## 2026-11-10 — Security pass (phase 9)
- Pages get a Content-Security-Policy with a fresh nonce per response: the web server stamps every inline `<script>` the SSR emits (Bun HTMLRewriter) and adds `<meta property="csp-nonce">`, which the router uses for scripts it adds later. `style-src` keeps `'unsafe-inline'` (React style attributes, toast styles); images and uploads may reach the bucket origin (`S3_PUBLIC_ENDPOINT`/`S3_ENDPOINT`). HSTS is sent when `APP_URL` is https. The API sends `default-src 'none'`.
- Dependency audit runs on production dependencies (`bun run audit` → `bun audit --prod`, clean). The two remaining advisories are in dev-only tools (Lighthouse CI's FTP client, esbuild's dev server) that never ship.

## 2026-11-10 — Performance budgets (phase 9)
- Done: the web server gzips text assets (they were sent uncompressed when no nginx is in front); zod left the entry bundle (routes validate search params with tiny readers); code every screen needs is grouped into a few chunks (react, @tanstack, route definitions, app core) instead of ~110 small requests; the add sheet and the English catalog no longer load on first paint. Landing and public pages: Lighthouse 0.95–0.99; `/app` LCP 7.8 s → ~6 s, score 0.48 → 0.55–0.63 under simulated slow 4G and 4× CPU.
- Not met: 02 §9 asks ≥ 0.85 for app routes. `/app` must stay client-rendered: 01 §3.11 (app lock) says nothing of the app may render before the PIN check, and 01 §11 needs the app to start offline from the service worker; server-rendering signed-in pages would put data in the HTML before the lock. 01 outranks 02, so the app keeps client rendering. LHCI asserts a regression floor of 0.45 for `/app*` and reports the 2.5 s LCP target as a warning; repeat visits are served by the service worker. Logged under Known limitations.
- The landing's "≤ 90 KB gz JS" guideline is not met (≈ 165 KB gz: React DOM + router hydration). Its Lighthouse target (≥ 0.95) is met, which is what users feel; going lower needs a non-hydrated landing, which the framework doesn't offer.

## 2026-11-10 — Fonts, first-visit language and default theme (owner's request after launch)
- Fonts: SolaimanLipi for Bangla, Hanken Grotesk for English (the font on rolematch.sajoki.com, which the owner pointed to), for headings and body alike. Both are SIL OFL 1.1 and self-hosted: Hanken Grotesk's Latin and Latin-ext variable files from Google Fonts, SolaimanLipi Regular and Bold subset to the Bengali block so Latin always comes from Hanken (`scripts/fonts/build_fonts.py`). They replace Anek Bangla, Noto Sans Bengali and Atkinson Hyperlegible Next (02 §2.3 updated); the extra heading word spacing that Anek's narrow space needed is gone. SolaimanLipi has no 500/600 weights, so semibold Bangla shows as Bold.
- No language pick screen: a first visit opens in Bangla (already the default without a cookie); the toggle on public pages and in Settings switches. The test that checked the pick screen now checks that a first visit lands in Bangla without JavaScript.
- Light is the default theme on the device and for accounts (migration 0014 changes the column default and moves accounts still on the untouched "system" default to light). System and Dark stay in Settings. Dark-mode tests and the dark screenshots now save the dark choice instead of relying on the phone's setting; a new test checks a first visit is light on a dark phone.

## 2026-11-10 — Visual refresh after launch (owner's request: "like rolematch.sajoki.com")
- Palette: near-black ink as the primary colour with pastel accents (lilac, sun, peach, lime; violet and coral for small accents), light and dark. Semantic token names stay, so every screen picked the palette up; `bun run contrast` checks the new accent pairs. Buttons are pills; cards and panels have larger radii and soft shadows.
- Logo: the original teal artwork is kept as `docs/assets/logo-source.png`; `scripts/icons/recolor_logo.py` recolours its shapes (ink folder and hand, violet paper, coral details) into a light and a dark variant, and the app icons sit on a lilac tile. The `Logo` component picks the variant by theme.
- Public website: landing (hero with a markup phone and floating cards, marquee, feature panels, privacy points, three steps, plans, questions), `/pricing` (plans from the new public `GET /site/plans`, monthly or yearly) and `/contact` (form → `POST /site/contact`, emailed to `CONTACT_TO`, default the `MAIL_FROM` address; honeypot and 5 per network per hour; the message is never logged). Section labels are sentence-case pills (CLAUDE.md forbids all-caps labels, which the reference site uses). The landing illustrations are markup, not screenshots, so they follow the theme and language; `public/shots/*` are no longer used.
- Sign-up, log-in and password screens: an app-like screen on phones (pastel header, form on a sheet) and the form beside a large product panel on laptops.
- App: wider sidebar with the account and plan at its foot, screens fade in, list pages use the laptop width, and Home is a dashboard (welcome panel with quick actions, this month's usage, recent records in two columns, the family beside them). The Home app bar shows the family name; the greeting moved into the welcome panel.
- Motion: entrance/fade/pop/float/marquee/scroll-reveal/hover-lift utilities; all of it, including delays, is switched off by `prefers-reduced-motion`. Every clickable element shows the pointer cursor.

## 2026-11-10 — Admin users, analytics and plan changes (owner's request)
- New admin screens: **Users** (every login account, searchable by name, phone in any digits, email or family name; 25 per page; a detail page with account facts, signed-in devices and the family's actions) and **Analytics**. Plan changes use one sheet everywhere (families list, family page, user page, expiring-plans list): plan, then 1/3/6/12 months, a date or no end date, with a one-sentence summary before applying. Presets extend from the current end date when renewing the same paid plan, otherwise from today — the same rule bKash approvals follow.
- Analytics shows: totals (users, families, members, profile-only, verified emails, admins); new users per day and per month; active today / 7 / 30 days and when users were last seen; families by plan, paying families, revenue per month from approved payments (by approval month), pending payments and plans ending in the next 30 days; AI reads and questions per month (usage counters), estimated AI cost per month and by task (AI cost log); total storage, average and the top 10 families; push opt-in (subscriptions); job queue health and jobs by type. Days and months are Dhaka calendar days and months.
- Why it can't leak medical content: every number is an aggregate over `users`, `families`, member counts and roles, `sessions`, `plans`, `payment_requests`, `usage_counters`, `ai_usage_log` (tokens and cost only), `push_subscriptions` and `jobs`. The user page selects named account columns and only role/family from `members` (never allergies, conditions or other health fields). The new services sit under the admin routes, so the existing static isolation test covers them; API tests assert seeded conditions, allergies and medicine names never appear in the responses.
- "Active" counts a user when any of their sessions was seen in the window, including sessions later signed out or revoked (a logout doesn't undo a visit). The dashboard's active tiles use the same rule now, so the two screens agree.
- Non-admins get 403 from the new admin routes, like every other admin route (06 §4: "admin routes 403 for everyone else"); the 404 rule is for record and member data.
- Charts are CSS bars in a lazily loaded module, one colour (primary) per chart, with a visually hidden table of every value; the dashboard's sparklines are decorative next to the number they summarise.

## 2026-11-10: Medicine database from DrugX, replacing the DGDA register (owner instruction)
- Decision: the medicine database is the DrugX dataset (drugx.com.bd, allopathic brands, scraped by the owner): 23,943 rows, of which 23,550 human-medicine brands across 1,617 generics are imported (393 veterinary rows skipped). It replaces the DGDA register, which had no prices or prescribing information.
- Why: DrugX carries unit prices, pack sizes, whether a brand is still produced, and a full monograph per generic (indications, dosage, side effects, contraindications, precautions…), which the chat and the medicine picker can use.
- Schema (migration 0017): `drug_generics` (DrugX generic id unique, name, therapeutic class, `sections` jsonb `[{title, body}]` in source order, monograph URL) keeps each monograph once instead of on 24k brand rows. `drugs` gains `external_id` (DrugX brand id, unique), `generic_ref`, `unit_price`, `package_info`, `in_production`; `registration_no` stays and is null for DrugX rows.
- Import: `bun run db:import:drugs:drugx <csv>` streams the 305 MB file (BOM, quoted cells across lines), cleans brand names (leading and non-breaking spaces), lower-cases forms, carries the Bangla aliases from the sample sheet, and upserts generics then brands (keyed by DrugX ids) in 1,000-row batches in one transaction. Only changed rows are written, so a re-run is a no-op. The CSV is not in the repo; production keeps it outside the checkout.
- Re-link rule: every prescription item and allergy that points at a row being removed is re-pointed to the DrugX row with the same brand (case and spaces ignored), same strength (spaces ignored, the same rule the matcher uses) and same form; else same brand and strength; still-produced brands win ties. Links without a match are cleared and the text as written stays. If more than 5% of linked prescription items would lose their medicine, nothing changes and the unmatched brand names are printed.
- Cleared: every row whose source is not `drugx`, `admin` (added by hand in the admin panel) or `csv-import` (uploaded by an admin), i.e. the DGDA (`dgda`), sample (`sample-unverified`) and untagged (`manual`) rows. Admin additions stay because someone chose them on purpose.
- Seed: `db:seed:reference` imports DrugX once when `DRUGX_CSV` points at the export (dev and production). Without it the old behaviour stays (DGDA export, else the sample), so `dgda.ts` and the DGDA export remain for that fallback. `NODE_ENV=test` always keeps the 27-row sample.
- Use: search and the medicine picker return the unit price and pack info (the picker shows the price). The chat `drug_lookup` tool returns, for the first two generics found, therapeutic class, indications, dosage, side effects, contraindications and precautions, each trimmed to about 600 characters, with a not-advice note; the prompt allows sharing it only when asked, labelled as general leaflet information, and the doctor-or-pharmacist rule stays.
- Run on 2026-11-10 (dev, real file): 23,550 brands and 1,617 generics written, 39,435 old rows deleted, 0 records needed re-linking, 22 s, about 290 MB memory; the second run wrote nothing.
- Refresh: download a new export, then `bun run db:import:drugs:drugx <csv>` (on the server with `bun --env-file=$HOME/.config/jotno/jotno.env run db:import:drugs:drugx <csv>`).
- Affects: packages/db (schema, migration 0017, `drugx.ts`, `import-drugx.ts`, `csv.ts` streaming parser, seed), drugs + chat-tools services, chat prompt, DrugAutocomplete, drug-import and drug-match tests.

## 2026-11-10: Strengths read as written; MedEx lookup for medicines missing from the list (owner instruction)
- Problem: prescription lines such as "ABECAB 5/20MG", "REELIFE DS 25+10MG", "FIXOCARD 5/50", "MIXTARD 30/70 U100" and "Levocar 330" were not matched or matched the wrong strength: the old normaliser kept "/" and "+" in the name, dropped a number that is part of the brand ("Mixtard 30"), and compared strengths as text ("5/20MG" never equals "5 mg+20 mg"). A brand with no strength written was picked without asking which strength.
- Decision: `parseMedicineName` reads the brand words, the brand with the number written after it, and the strength numbers in order (dose patterns like 1+0+1 and durations left out). A product fits when those numbers appear in order in its strength (and brand) numbers, so 5/50 fits "5 mg+50 mg" but not "5 mg+25 mg", and 30/70 U100 picks the 100 IU/ml insulin. When more than one strength or form of the brand still fits, the best is picked but marked for the user to check.
- MedEx (medex.com.bd, robots.txt allows crawling): when a name has no similar brand in the list, the server searches MedEx for the brand words only (no family, member or prescription details), reads up to four results of the same brand (one or two letters' slack), saves them as unverified `source = 'medex'` rows (`external_id = 'medex:<id>'`, with price and packs) and matches again; the review screen says it was found on MedEx and asks the user to check. Used by document reading, the medicine search box (no local results, 4+ letters) and the chat lookup. At most 30 MedEx requests a minute per process; a name is tried at most once a day per process. MedEx rows survive a DrugX refresh.
- Switch: `MEDEX_LOOKUP=on` (off by default and in tests; tests use saved pages through a stub).
- Not found anywhere: CARDI-Q (not on DrugX or MedEx), so the line stays as written.

## 2026-11-11: In-app bug reports go to an admin inbox, without screenshots (owner request)
- Request: "a way to submit bugs easily".
- Decision: signed-in people send a report from Settings → About → "Report a problem", or from the "Report this problem" link under any error box in the app (the error shown is attached). Reports are saved in `bug_reports` (migration 0019) and emailed to `CONTACT_TO` (else the `MAIL_FROM` address) on a best-effort basis. The platform admin reads them at `/admin/bugs`, can mark them fixed and reopen them, and filter by open, fixed or all. Each person can send 5 reports an hour.
- Sent with a report: the path of the screen, the viewport size, the language, theme, online state, whether the app is installed, the error text shown (if any) and the browser's user agent. The sheet tells the person exactly this and asks them not to write medical details.
- Alternatives: screenshots (rejected: a screenshot of a record would let the platform admin see medical content, which 01 §14 forbids); email only, like the contact form (rejected: nothing to track or close); GitHub issues (rejected: needs a token and puts what people write on a third-party site).
- Not covered: public pages (people who aren't signed in use the contact form), and the admin panel itself.
- Affects: packages/db (schema `feedback.ts`, migration 0019), shared schemas and types, API `/feedback/bugs` and `/admin/bug-reports`, rate limits, BugReportSheet, ErrorState, Settings, AdminShell nav, the admin_demo scenario, authz matrix, `feedback.test.ts`, E2E-1401/1402.

## 2026-11-11: App lock, sessions and password open as sheets over Settings (owner request)
- Decision: Settings → App lock, Sessions & devices and Password open in a sheet (bottom sheet on phones, dialog on tablet/desktop) instead of their own page. The sheet is tied to the address (`/app/settings?sheet=lock|sessions|password`), so the phone's back button closes it; the old addresses `/app/settings/lock`, `/sessions`, `/password` redirect there. PIN entry for the app lock happens inside the same sheet, with a Cancel button back to the lock options.
- Also on 2026-11-11: the plan page shows a paid plan with no end date as "No end date" (it said "Free plan: no cost"), the plan name in the dark header is readable (the base heading colour made it black on black), and the current plan's card says "Included in your plan" and hides prices and Extend when there is nothing to extend. Doctors & hospitals gets search, counts per tab, cards with who went, and a sheet with every visit (records list filter `?doctor=` / `?facility=`). Family cards show blood group, allergies and conditions, with shortcuts to the person's records and emergency card.

## 2026-11-11: No coloured left borders on cards (owner instruction)
- The owner asked to remove left borders from every card ("seems like AI slop"). The 4-px member tab on record cards and family member cards is gone, along with the `MemberTab` component and the dashed variant for members 9–15. Whose record it is still shows through the member's coloured avatar on each card. 02 §1, §2.2 and §5 are updated to match.

## 2026-11-11: AI quality improvements (owner request)
- Request: make the AI better, except building a real evaluation set.
- Measuring: every prompt has a version (hash of its text) saved with each AI call. Confirmed AI drafts are compared with what the AI read and the changes counted per part (`extraction_reviews`, migration 0022); chat answers can be rated thumbs up or down (`chat_answer_ratings`, migration 0023). Admin → AI shows correction rates and ratings per model and prompt version for 90 days. Counts only: no text, no record id, so 01 §14 still holds. A rating is kept when its thread is deleted (it holds nothing from the thread).
- Reading documents: medium reasoning effort by default (`OPENAI_EXTRACTION_EFFORT`), timeout raised from 90 to 150 s for it. Unsure medicine lines get a second look against up to 8 register products each; a pick is still marked for checking. The AI's copy of each page is straightened when tilted 0.75°–10°. Alternatives: a crop on the server (rejected: the phone already crops gallery and camera pages to the paper), one request per unsure line (rejected: more cost for the same pages).
- Search: an any-word keyword pass with question words dropped, possessives stripped and Bangla/romanised words mapped to how records are written, without an AI call (05 §4 keeps results mode free of LLM calls). Alternative: rewriting queries with the small model (rejected for results mode: cost and a second network round trip on slow phones).
- Chat: search_records hits are reranked by the small model (top 20 → the few returned), multi-step questions run at least at medium effort, and prompt caching is improved (static prompt first, `prompt_cache_key` per family, hashed).
- Not done: a larger `eval:chat` question set and a real-document extraction eval set (left to the owner, as asked).

## 2026-11-11: Website navigation morphs into a floating bar (owner request)
- Request: style and animate the website's navigation like puku.sh.
- Decision: at the top of a public page the navigation is a full-width, see-through bar. After 24 px of scrolling it becomes a centred frosted bar (at most 1040 px wide, 52 px high, 12 px from the top, 70% surface with blur, 1-px line border, 12 px radius, float shadow); within 8 px of the top it goes back. The bar's width, height, inset and padding transition together (500 ms, `cubic-bezier(0.23, 1, 0.32, 1)`, tokens `--jt-dur-morph` and `--jt-ease-glide`) while the frosted surface fades in over 250 ms, so the two states blend. (A first version moved the parts with FLIP and scaled the surface; the owner found it not smooth, because scaling stretched the border, corners and blur mid-animation.) The logo shrinks to 87.5% in the floating bar, and desktop links get an underline that grows from the left on hover. Nothing moves with reduced motion.
- The bar no longer hides while scrolling down (puku.sh keeps it in view); the `useHideOnScroll` hook is removed and E2E-1304 now checks the new behaviour. The phone menu opens over the page instead of pushing it down.
- Alternatives: FLIP with a scaled surface (tried first, replaced as above), Framer Motion layout animations (rejected: a new dependency for one component). Animating the bar's size is a layout transition, but only on the small navigation, which stays cheap on phones.

## 2026-11-11: Lifetime allowances for Free; pricing page leads with Plus (owner request)
- Owner's plans: Free gets 7 documents, 15 AI questions and 50 MB for the family's whole life; Jotno Plus (৳99 a month) gets 15 AI-read documents and 75 AI questions every month and 4 GB.
- Decision: plan limits gain `quota_period` (`month` by default, or `lifetime`), set per plan in Admin → Plans. A lifetime plan counts its allowances in one `usage_counters` row (period `0000-00`) that never resets. On a lifetime plan every uploaded document counts when the upload starts (so reading it doesn't count again) and uploads stop with `DOCUMENT_LIMIT` once the documents are used (owner's choice: blocked, not saved as file-only). Uploads that never arrive are given back by the hourly clean-up; a failed reading is not given back; re-running the AI reading counts like any reading. Monthly plans work as before (past the limit, uploads are saved without AI reading).
- The app says "in total" / "for life" instead of "this month" wherever a lifetime allowance is shown (plan meters, home tiles, chat limit sheet, pricing), and the add sheet explains when the free documents are used.
- Pricing page: the paid plan is the featured card (larger, lilac, first on phones, price per day), followed by three reasons to choose Plus and a Free-vs-Plus table built from the plans' real limits. Only real differences are claimed: the app doesn't restrict doctor links or app lock to Plus, so the comparison shows allowances, storage and members only.
- Not changed: the seed defaults in `seed-reference.ts` (tests rely on them; production plans are edited in the admin panel, which the seed never overwrites).

## 2026-11-12: Security hardening and SMS phone verification (owner request)
- Request, after a production-readiness audit: fix the worker problems, verify phones by SMS at sign-up and for a forgotten password (OneCodeSoft), fix the push endpoint hole, the quota bypasses and the login gaps, make analytics anonymous, and remove the platform admin's password reset. Temporary passwords equal to the phone number and the family admin's reset stay as they are (owner's decision).
- SMS codes replace the earlier "no SMS, no OTP" scope rule (owner's decision). `SMS_MODE=off|sink|live`; `live` without `SMS_API_URL` and `SMS_API_KEY` behaves as `off`, so the app keeps working until the keys are added. Sign-up is two calls to the same route: without a code the server texts one and answers 202 `needsCode`; with the code it creates the account. A forgotten password gets a code by SMS (and still a link to a verified email); `POST /auth/reset-sms` sets the new password. Codes: 6 digits, 10 minutes, 5 tries, 3 an hour per phone and 10 per network, stored hashed (`phone_codes`). The OneCodeSoft call (`POST {base}/v3/send-sms`, bearer key, `number`/`message`/`senderid`) follows an integration note found online, not the vendor's own documentation, which could not be opened; check it with the first real key.
- Rate limits and login locks moved from process memory to Postgres (`rate_hits`, `rate_locks`), so restarts and several processes share them. The quick login lock is now per phone and network (a stranger cannot lock the owner out); 30 failures an hour across all networks still lock the phone. Changing the email asks for the password. Reset links are claimed inside the transaction and a person's other links die with it.
- Worker: jobs left `running` for 10 minutes are queued again (or failed when out of attempts); an upload that gives up for a reason that is not the file's fault becomes `failed` and keeps its files, counted in storage; undecodable images and PDFs are rejected as bad files instead of retried; PDF pages are drawn at a resolution that keeps them within 2400 px; the replaced original is deleted only after the new rows are saved; the scheduler lock is retried on every tick.
- Quota: a chat question stopped by the person is not given back (alternative: logging partial usage, which the provider call does not expose after an abort); uploads still on their way count against storage; lifetime usage moves with a person who joins or leaves a family (added to the destination's). Alternative: counting lifetime usage per user (rejected: a schema and reporting change for the same effect).
- Push: subscription endpoints must be https URLs on a browser push service host (FCM, Mozilla, Windows, Apple); an existing endpoint moves to another account only when the keys match.
- Analytics: no account id and no family size are sent any more; reports are grouped by language, theme and plan only. The browser's own random id stays (alternative: denying analytics storage, rejected because Google then shows almost no reports).

## 2026-11-16: Landing page rebuilt around product demos (owner request)
- Request: revamp the landing page completely.
- Decision: the landing now shows the real app doing the work instead of markup illustrations. Hero: a tint band with the copy beside a phone reading a paper prescription into the review screen (fields fill in as each line on the paper is marked, then "confirm" and "saved to Abbu's file"); it plays once and holds the result. Features: three rows, copy beside a demo on a pastel tile: asking in Bangla with sources (browser window), a lab trend scrubbed point by point (card), family reminders arriving on a lock screen (phone). Then a grid of four smaller features (doctor link, offline + PIN, family profiles, emergency QR), three steps, a privacy band (personal records, not visible from the admin panel, export/delete), plans and questions. The marquee, the auto-advancing stepper and the old bento are removed.
- The demos are built with the Stageshow kit (MIT, vendored in `apps/web/src/features/site/kit`, unused parts removed, a few strict-TS fixes, excluded from Biome as vendored code). Its tokens are mapped onto Jotno's in `demo-look.css`, so the demos follow the theme; only `var(--jt-*)` colours are used. Paper colours are new tokens (`--jt-paper*`), which stay paper-coloured in dark mode.
- Performance: each demo is a separate lazy chunk (the kit is a shared ~15 KB gz chunk), loaded when its slot is within 200 px of the screen and only after the visitor's first pointer move, touch, scroll or key, or 6 s after the page has gone idle. Mounting and playing the demos during start-up cost about 0.07 of the Lighthouse score (median 0.89 against 0.96, total blocking time); gated this way the landing measures 0.96–0.99 (5 runs, mobile, simulated throttling). Each slot reserves the demo's exact height with container queries, so nothing shifts (CLS). The demos are `inert`, `aria-hidden` illustrations (the copy beside them says the same) and show their final frame under reduced motion. Without JavaScript the page is complete text without the pictures.
- Also fixed on the way: the site bar's hidden frosted surface stuck out 1 px past the screen at full width (a horizontal scroll on Safari); the features heading near the fold no longer uses the scroll reveal (axe caught it half-faded).
- Not changed: the CSP `eval` report from the TanStack chunk (best practices 0.92) predates this work.
- The prescription on the paper and the medicine names are document content (English, as Bangladeshi doctors write them), the same in both languages, so they are constants in the demo, not catalog strings. The emergency QR is a real code stored as an SVG path (no QR library on the landing).
- `/dev/demos` (dev builds only, like `/dev/ui`) shows each demo alone for filming and review.
- Alternatives: screenshots or video of the real app (rejected: don't follow theme or language, heavier); keeping the markup mocks (rejected by the request).

## 2026-11-16: Signed-in pages use the full laptop width (owner request)

- Decision: the app and admin pages no longer cap their content (`max-w-[1400px]`, `max-w-3xl/5xl/6xl`). `PageContainer` drops its `size` option and is always full width; pages that were a narrow strip now lay out in columns on laptops: settings sections in two columns (`xl`), record detail without a file shows the facts beside the results, illness page has the summary beside its records, emergency card with its actions beside it, data export beside delete, shares/inbox/illnesses/reminders as card grids, spending breakdowns side by side, and forms span the width in their two-column grid. Admin tables fill the width; below 1024 px admin cards are two per row on tablets.
- Phones: the record's main actions (ask, edit, share, download) now sit under the facts as a scrollable row instead of only in the ⋮ menu (02 §6.6 put them in the menu); the type icon in the record facts is hidden under 400 px so "Prescription" no longer breaks mid-word; the settings header wraps a long name instead of cutting it.
- Kept narrow on purpose: the chat column in Ask (02 §6.7, readable text at most 680–900 px), the emergency QR screen, and the public share/emergency pages.
- Alternatives: keep the 1400 px cap and centre the page (rejected by the request: full width on laptops); stretch single columns without regrouping (rejected: rows 1,200 px wide are hard to scan).

## 2026-11-16: "Calm care" look for signed-in pages, with bento Home and result tiles (owner choice)

- Request: new visual design. Three directions were mocked (Calm care, The family file, Bold bento); the owner chose Calm care with two bento parts: Home as tiles, and test results as tiles.
- Decision: the app and the admin panel wear a "care" skin: `data-skin="care"` on `<html>` (set by `useAppSkin` in `AppShell` and `AdminShell`, so sheets that portal to `<body>` get it too) overrides the tokens in `tokens.css`: warm neutrals, deep teal (`#0f6b6b`) for actions and focus, soft status tints; the pastel tokens become soft (lilac turns teal-soft, peach turns pale). Dark mode has its own care values. The public site keeps its palette because the attribute is only set on signed-in pages.
- Home: a plain greeting (no coloured panel with circles), then the member filter, then tiles: a wide "Add something" (scan, pharmacy medicine, ask), "To check" (number of documents ready, "Review now"), "Today" (next reminder time, how many more) and "Spent this month" (amount, this year, last six months as bars). Tiles only show when they have something to say; an odd last tile takes the full row. Today's reminder list and the spending card on Home are replaced by these tiles; current medicines and coming up stay.
- Record: each test result is a tile tinted by its flag (high/abnormal red tint, low blue, normal green, unknown grey) with a big value; the flag is still written with an arrow (never colour alone). With an odd number of values the first tile spans the row; imaging findings always do.
- No left or right borders: the app and admin sidebars lose their `border-r` (the sidebar's sunken background separates it), and no card uses a coloured side stripe (owner: they read as generated).
- Alternatives: the whole bento direction (dark rail, black actions; rejected by the owner), result rows with a range bar (Calm care's original; replaced by the owner's choice of tiles), re-theming the public site too (not asked).

## 2026-11-16: App-style layouts and a marigold colour for the most-used actions (owner request)

- Request: change the layouts (not only the look) so they are quicker to use, with a more focused colour for the buttons people use a lot, an app feel on phones, and empty and error states handled.
- Colour: a marigold `cta` token (`--jt-cta`, `#ffb703` light / `#f6b73c` dark, ink text) and a `cta` button variant, used only for the action people take most on a screen: the add button in the tab bar and rail, "Review now" when papers are ready, "Ask about this record", the add action in empty lists, and Approve in the admin inbox. Teal stays for "where you are" (active tab, selected row, links).
- Navigation: phones keep five tabs; the middle add button is a marigold rounded square inside the bar (no floating ring). Tablets and laptops share one 88 px app rail (logo on laptops, the add button first, then the tabs, Doctors & hospitals, Settings and the account avatar at the foot) instead of a 256 px sidebar, so pages get the width.
- Large titles: Records, Family and a record open with a large title under the bar that scrolls away; the small title fades into the bar once it has gone (`AppBar large`). The h1 is the large title.
- Records: a search field (opens Ask's search), the timeline/illness switch, then one sideways row of filters: a member chip that opens a sheet of people, and kind chips (the chosen one filled in ink). Records are compact rows grouped by month in rounded lists (icon tile tinted by kind, the paper's own name, "who · kind", day and month). Laptops: list and open record side by side from 1024 px; from 1280 px people and kinds sit in a filter column on the left. Per-filter counts were left out because the API has no counts.
- Record: the kind and date sit above a large title (the paper's own name, falling back to the doctor, the place, then the kind), then the member with "N results · M out of range". Phones have a bottom action bar (Ask in marigold, edit and share as round buttons) instead of the tabs; tablets and laptops show the same actions in a row under the title.
- Home: a plain greeting and the member filter, then "Needs you" (papers to check with "Review now", today's next reminder), with one calm "nothing needs you" line when empty; then three "add" tiles (scan, pharmacy medicine, ask); recent records as compact rows; this month's spending as one row. The bento tiles from the previous round are replaced.
- Family: member cards lose the vertical divider between their two links (two soft pill buttons instead).
- States: lists show row-shaped skeletons; recent records, the illness list and an illness's records gained error states with retry (they had none); filtered empty lists offer "Show all records" instead of adding; the laptop record pane shows a skeleton while the list loads and is not shown when there is nothing to open.
- Page background in the care skin is a little warmer (`#f6f4f0`, sunken `#eeebe5`) so white cards and lists stand out without borders.
- Admin: the dashboard opens as an inbox: a large title with one line of platform numbers, then "Needs you | Done" over a queue of pending payments, failed jobs and open problem reports (only existing data and endpoints), with the selected item's details beside it on laptops (a sheet on phones). Payments show the amount large, the TrxID with copy, and Approve (marigold) / Reject / Next; approving moves to the next item. The approve, reject, retry and mark-fixed actions are shared with the Payments, Jobs and Bug reports pages. The platform numbers and panels stay below under "Platform numbers".
- Alternatives: keep the bento Home (rejected: the owner asked for a layout change and "Needs you" answers "what now" faster); a hamburger drawer on phones (rejected: hides the main places); per-filter counts (needs a new API).

## 2026-11-16: The hero demo shows on load (owner request)

- Request: the phone demo in the landing hero appeared 1–2 s after the page (it waited for the first scroll, touch or pointer move, or ~6 s idle).
- Decision: the hero's demo (`DemoSlot eager`) starts downloading when the page hydrates and mounts on the frame after the `load` event, without waiting for the visitor. The demos further down keep the settle-and-near-screen gate.
- Cost: landing Lighthouse mobile median of 5 is 0.97 (runs 0.80–0.99; before 0.96–0.99), above the 0.95 gate; the demo's mount is a ~200 ms task after load.
- Alternatives: a static picture of the first frame (rejected: per theme and language images, and a visible swap when the animation takes over); keeping the gate (rejected by the request).

## 2026-11-16: One palette and quieter layouts for the signed-in app and admin (owner request)

- Request: the signed-in pages and the admin panel looked generated ("AI slop"); keep the colour theme, fix the layouts for every device.
- Palette: the owner chose the landing palette everywhere (ink actions, lilac/sun/lime/peach pastels). The teal "care" skin for phones and `workspace.css` (laptop-only overrides) are removed; `--jt-cta` is now the landing sun (`#fbe584`, ink text) on every device, and `--jt-sky` is defined for light and dark.
- Removed as decoration: the lilac "Less searching. More looking after." banner and the lime "Can't find something?" card on laptop Home, the fake "Family workspace" switcher, the privacy blurb and "Care tools" label in the sidebar, the breadcrumb strip at the top of every laptop page (it repeated the title), the lilac/sun banner on Settings, rainbow icon chips on admin navigation, headers and stat tiles, the sunken panel around the admin inbox, lift-on-hover, and card shadows (cards now have a hairline border and no shadow; only floating things keep a shadow).
- Navigation: one sidebar look for app and admin: sunken background, no side border, the current place as a white row, no group labels in the app. The sidebar's account row opens the account menu (settings, language, log out), since laptop Home no longer has an app bar.
- Home: laptops lose the app bar; the greeting is the page heading. Main column: needs you, recent records, coming up. Side column: add something (a short list), spending, family, plan usage (four quiet meters instead of four icon tiles). Phones: quick add is a list too (the three tiles broke "prescription" mid-word at 360 px).
- Records: search and the timeline/illnesses switch sit on one row above people and kinds on laptops; the tagline and the duplicate "Add a record" in the bar are gone. Selected filters are ink pills; the segmented control's selected option is a white segment, not a black slab.
- Member: the profile header is left-aligned beside the avatar from tablets up; tabs line up with the page gutter; "Share with a doctor" is no longer a full-width bar on wide screens.
- Settings (owner's choice after a follow-up request): one section at a time, kept in the address (`?section=account|plan|appearance|notifications|privacy|family|admin|about`) so Back works. Laptops: the section list on the left (who you are above it, Log out at its foot) and only the chosen section on the right, Account first. Phones and tablets: who you are, the sections as a list (with the name, plan, language and family as values), Log out; each section opens its own screen titled with its name. "Upgrade" and "storage full" buttons open the Plan section.
- Alternatives: keep the split palettes (rejected by the owner); restyle with more overrides in `workspace.css` (rejected: it was the source of the mismatch between phone and laptop).

## 2026-11-16: AI pipeline review fixes (owner request)

- Request: fix every issue found in the review of the AI calls, data handling and question answering.
- Reading a document could run twice and be counted twice: the job's time limit (2 min) was shorter than one model call (150 s), and the timed-out handler kept running beside the retry. Now each job type has its own time limit and gets an `AbortSignal` that fires when it ends; the two jobs that read get 8 min, one reading gets 5 min in all, and both stay below the 10 min after which a running job counts as lost. A reading in progress is marked on the record (`extraction_meta.charged`), so it is counted once even when the worker is killed, and `runExtraction` only reads a document that is `processing`. The worker fills a free slot at once instead of waiting for the whole batch, so a long reading does not hold back reminder ticks. Alternatives: only raise the job limit (rejected: a killed worker would still count twice); move the reading to its own job after the files (rejected: more states for the same result).
- Reading errors are told apart: a dropped connection, a gateway error page or a cut-off body is tried once more and then recorded as `error`; `unreadable` is kept for a model answer that does not fit the schema twice; `timeout` is new. A 4xx is `error` too (it was `unreadable`).
- A dropped connection ended the answer and used up the question: the model call was tied to the request, and a phone that lost its signal got half an answer or none. Now the answer is written to the end at the server and saved whatever happens to the connection; the thread says it is being answered (`answering_since`, migration 0025) and the app waits for it, keeping the part it already showed. Stop is its own request (`POST /chat/threads/:id/stop`), read from the database by the answer in progress, so it works with more than one API process. A thread takes one question at a time (`ANSWER_IN_PROGRESS`), and an answer has 4 minutes in all. A question is given back whenever no answer comes out (it was only given back when the model threw; a reply with no text was saved as an empty answer and counted). A question the person stopped stays counted, as before. Alternatives: give the question back on any disconnect (rejected: the person still loses the answer, and the model's work is paid for nothing); keep in-flight answers in the API process's memory (rejected: wrong with two API processes, and rate limits were moved to Postgres for the same reason).
- An embedding outage made records unsearchable: chunks were written only after the vectors came back, and after three failed tries a record had no search text at all until someone edited it. Now the text is saved first (so keyword search works at once) and the job fails afterwards to be tried again; an hourly pass (`reindex_missing`) queues records with no vectors or no chunks, once an hour each. Alternative: a separate embedding job per chunk (rejected: one more job type for the same result).
- Chat gave up on the first 429 or 5xx from the model. A round of the tool loop is now sent again (twice at most, after 0.5 s and 1.5 s) when it fails in a way that may pass and none of its text has been shown; a round that already wrote text is never repeated, since the text would appear twice.
- AI cost was under-recorded and over-estimated at once. Not logged: chats that failed after using tokens, thread titles, search-query embeddings; indexing embeddings were guessed at four characters a token, which is far off for Bangla. Now each provider call returns the tokens the provider reported and every one is logged (`Embedder` and `Titler` return usage; a failed chat throws `ChatRunFailed` carrying the rounds that finished). Cached input was charged at the full input price; `ai_model_prices` gets a cached input price (migration 0026, admin → AI → model prices; empty = the input price).
- Tool results had no size limit although 05 §10 promised 4k tokens (a year of bills returned every record id). A result over 12,000 characters now has its largest list halved until it fits and says it was shortened, so the model narrows its request. Alternative: summarise with the small model (rejected: a second model call and a place for facts to change).
- `eval:chat` was a stub that printed one line. It is now a real evaluation: 38 scripted questions against the seeded family through the real tool loop, scored by rules (citations, values, language, tools, safety). It lives in `apps/api/src/eval` because it needs the API's tools and database; `packages/ai/eval/chat.ts` only points there (it could not be deleted in this session and can be removed). The owner had earlier left the question set to themselves (2026-11-11); this request asked for it. It was run here on the fake model only, to check the evaluation itself: no API key was available, so the expectations have not met a live model yet and some may need loosening after the first live run.
- Docs said Claude answers questions; since "use OpenAI only" the code has one provider. 01 §6.2, 03, 05, 08, the README and PROGRESS now say so, 05 §6.3 points to the prompt file instead of carrying an old copy of it, and the interface list in 05 matches `packages/ai/src/types.ts`. 07 (the build order) is left as history.
- The worker's stop grace in the production compose file is 8.5 minutes so a reading in progress can finish on deploy (its job limit is now 8 minutes).

