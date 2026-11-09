# 07 — Build Phases

Build all phases **in order, without stopping for input**. Each phase ends with the gates in `06-testing.md` §9. Inside a phase, work in small vertical slices (DB → service → API → UI → tests) and commit after each slice.

Legend: **Deliverables** = what must exist; **Done when** = acceptance criteria in addition to the standard gates.

---

## Phase 0 — Foundation
**Deliverables**
- Bun workspaces monorepo exactly as `03-architecture.md` §2; TypeScript strict everywhere (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); Biome config; path aliases.
- `infra/docker-compose.dev.yml` and `.test.yml`: Postgres 16 with pgvector (image `pgvector/pgvector:pg16`), MinIO (+ bucket bootstrap with CORS), Mailpit.
- `packages/shared/src/env.ts` env validation; `.env.example` with every variable.
- Drizzle setup with first migration (extensions + `jobs`, `app_settings`, `plans` + seed), seed runner.
- Hono API skeleton: health route `/api/health` (db + storage check), error handler, request id, JSON logger with redaction, CSRF middleware, test-routes mount guard.
- Worker skeleton: job loop + scheduler with advisory lock + `clock` abstraction.
- TanStack Start app: routing skeleton (public, `/app`, `/admin`), Tailwind v4 with **all design tokens**, fonts self-hosted, i18n runtime with `bn`/`en` catalogs and missing-key marker, theme switching, the full **design-system component set** from `02-ux-design.md` §5 rendered on a `/dev/ui` route (non-production only) in both languages.
- App shell: BottomNav / NavRail / Sidebar responsive behaviour, AppBar, safe-area handling, offline banner (stubbed), skeletons.
- Manifest, icons (copy from `docs/assets`), custom service worker build step (precache shell; registers; update toast).
- Playwright config with projects and the global page helpers; Vitest + bun test setup; Lighthouse CI config; `scripts/contrast-check.ts` validating token pairs; `scripts/ux-shots.ts`; `scripts/make-fixtures.ts` (synthetic documents + fixture JSONs for all later phases).
- `bun run verify` working end-to-end.

**Done when**: `/dev/ui` screenshots at 320/360/1366 in bn/en reviewed and polished; contrast script passes for light and dark; SW registers in e2e; empty stack boots from clean clone with one command.

---

## Phase 1 — Accounts, families, members, settings basics
**Deliverables**
- Tables: users, families, members, invitations, sessions, password_resets, email_verifications, security_events.
- Phone utilities (normalize/validate/format, Bangla digits) with exhaustive unit tests.
- Auth: sign-up with consents, login, logout, lockout & rate limits, forced password change gate, change password, email add/verify, forgot/reset via email, admin reset, sessions & devices.
- Families & members: create on sign-up, onboarding flow (4 steps), add login/profile members, upgrade profile → login, invitations (send/accept/decline/expire), roles (promote/demote), transfer ownership (UI can come in phase 8 but API now), member profile editing (basics, body, allergies with drug autocomplete stub, conditions), member colours, avatar upload (crop to circle, WebP).
- Screens: Landing (first version), language pick, signup, login, set-password, forgot/reset, onboarding, Home (skeleton content + member strip + invitation card), Family tab, Member page (Overview tab only), Settings (Account, Security → sessions, Appearance & language).
- Authz module (`apps/api/src/authz`) + the authz matrix test harness (grows every phase).
- Platform admin seed from env (forced password change on first login).

**Done when**: E2E-101…110 pass; authz matrix covers all routes; Lighthouse `/` and `/login` ≥ 80 perf.

---

## Phase 2 — Records core (without AI)
**Deliverables**
- Tables: records, record_files, episodes, doctors, facilities, prescription_items, lab_results, bills, bill_items, follow_ups, vaccinations, drugs (+ seed + trigram indexes), lab_tests (+ seed), vaccine_schedule_items (+ seed).
- Storage service (S3 presign, HEAD verify, delete), upload init/complete, magic-byte validation, previews/thumbnails/PDF rasterization in `process_upload` (AI step stubbed to `file_only` this phase), storage accounting, orphan cleanup.
- Client: image compression + EXIF strip, **CaptureFlow** (camera input, crop/rotate/enhance, page strip with reorder), multi-select upload with one/separate prompt, upload progress pill, background upload continuation across navigation.
- Add sheet (all 5 entries; vaccination entry can be basic), manual forms for prescription/test/bill/other, **pharmacy entry**, drug autocomplete.
- Records tab (timeline + episodes), Record detail with FileViewer, edit, move member, privacy toggle (rules enforced), delete, download; episodes CRUD.
- Plan limit enforcement: members and storage (quota helpers generic for later AI counters).

**Done when**: E2E-201…210 pass; FileViewer works with touch (pinch/swipe) in mobile projects; uploading a 10-page PDF on the `mobile-chrome` project completes; UX review done for all capture screens at 320 px.

---

## Phase 3 — AI extraction & review
**Deliverables**
- `packages/ai`: interfaces, OpenAI extractor (structured output), fake extractor + fixtures, usage logging, prompt files.
- Post-processing: dose pattern parser, rx normalization tables, drug matching, allergy check, lab normalization + unit conversion, patient-name check, doctor/facility matching, low-confidence list.
- `usage_counters` + atomic quota checks for `ai_uploads`.
- To review inbox, Review screen (mobile stacked / desktop split), MedicineEditor, LabResultRow editor, BillEditor, "Please check these" summary, warnings banners, confirm/save-without-details/retry/delete, post-confirm sheets (reminder suggestions are **computed and shown**, saving them arrives in phase 6 — until then the sheet shows only "Add to episode" and the reminder step is hidden behind a feature flag), polling, push "ready to check" (sink).
- Home "To review" card and nav badge.
- `bun run eval:extraction` harness (live only).

**Done when**: E2E-301…307 pass; ≥ 40 dose-pattern unit cases and ≥ 30 lab normalization cases pass; review screen reviewed at 320/360 px with keyboard open.

---

## Phase 4 — Search & Ask
**Deliverables**
- `search_chunks`, `index_record` job, embedder (OpenAI + fake), hybrid search with RRF, snippets/highlights.
- Ask tab: Results mode with filter chips, recent searches.
- Chat: threads/messages tables, SSE endpoint, Claude chat model with tools (§6 of `05-ai-pipeline.md`), fake chat model, citations protocol, inline lab chart, quotas for `ai_questions` with refund, thread titles, threads drawer, suggested prompts (personalised, both languages), stop streaming, markdown rendering (sanitized).
- Search entry from Records app bar.

**Done when**: E2E-401…408 pass; authz tests prove tools can't reach private/cross-family data; chat answers render correctly at 320 px with long Bangla text and tables.

---

## Phase 5 — Health tracking
**Deliverables**
- Member page tabs: Records, Medicines (current/past, mark stopped), Tests (list + sparklines → trend page), Vaccines (EPI tracking + manual), Spending.
- Lab trend page with reference band, presets, table toggle.
- Spending page (family-wide) with breakdowns and claim filter; bill claim status editing.
- Doctors & hospitals directory with merge.
- Home: current medicines / coming up sections.

**Done when**: E2E-501…505 pass; charts have accessible table fallbacks and pass axe; numbers use tabular figures and Bangla digits in bn.

---

## Phase 6 — Reminders & push
**Deliverables**
- Tables: reminders, reminder_recipients, reminder_deliveries, push_subscriptions, push_sink.
- VAPID setup, subscribe/unsubscribe endpoints, SW push + notificationclick + snooze action.
- Schedule expansion (slots/once/repeat) in family timezone, `reminder_tick` with idempotent deliveries, pause/snooze, family slot settings.
- Reminder creation from prescriptions (post-confirm sheet enabled), from follow-ups, from vaccine schedule, custom reminders; recipients picker.
- Reminders page; notification settings (permission state, test notification, per-kind toggles); contextual permission request; iOS install guidance.
- Push for: extraction ready (phase 3 sink → real), plan events (wired in phase 8).

**Done when**: E2E-601…604 pass; unit tests cover DST-free Asia/Dhaka schedule expansion, end dates, continuing courses, slot edits.

---

## Phase 7 — Sharing, emergency, offline, app lock
**Deliverables**
- Shares (create/revoke/list, summary job with Claude + fake), public `/s/:token` page (SSR, printable), QR generation (client lib, lazy).
- Emergency cards: editor, public toggle, rotate, public `/e/:token` page (SSR, bilingual), wallpaper & wallet-card PNG generation (canvas, client-side).
- Offline: IndexedDB store, recently-viewed LRU, emergency cards sync, file preview caching in SW, offline banner, network-only action guards, offline upload queue.
- App lock: PIN setup/change/disable, WebAuthn biometric, lock timeout, lock screen, wipe on 5 failures.

**Done when**: E2E-701…708 pass; public pages score ≥ 95 Lighthouse performance and accessibility on mobile; emergency page readable at 320 px and prints on one A4 page.

---

## Phase 8 — Plans, payments, admin panel, data lifecycle
**Deliverables**
- Plan screen with usage meters, upgrade flow with bKash instructions, payment requests, history; expiry warnings/downgrade job with grace.
- Platform admin panel: dashboard, families (plan edit, password reset, disable), payments queue, plans & settings, drug DB (CRUD, merge, CSV import with preview), lab tests catalog + unmapped names, vaccine schedule editor, AI usage & model prices, jobs (retry).
- Leave family, remove member, transfer ownership UI, delete family, delete account, export (self/family) with ZIP + index.html.
- Push notifications for payment approved/rejected and plan expiry.

**Done when**: E2E-801…808 pass; admin usable at 360 px (tables → cards); static test proves admin routes don't touch record tables.

---

## Phase 9 — Polish, hardening, deployment
**Deliverables**
- Full Bangla copy pass (natural wording, consistent terms; produce `docs/glossary-bn.md` of chosen terms), English copy pass.
- Landing page final (real product screenshots from `ux:shots`), privacy policy & terms drafts (bn/en).
- Accessibility pass (screen-reader labels, focus order, live regions), large-text mode verification.
- Performance pass to final budgets (bundle analysis, lazy chunks, image sizes, font subsetting).
- Security pass (`03-architecture.md` §11 checklist, headers, CSP, rate limits, dependency audit, log redaction test, test-routes disabled in prod assertion).
- Production artifacts: Dockerfiles, `docker-compose.prod.yml`, nginx config, backup script, `docs/08-deployment.md` verified end-to-end on a local "prod-like" compose run.
- Final full regression (E2E-901…904 + all previous) on all Playwright projects, final UX review of every screen.

**Done when**: all gates green with final Lighthouse budgets; `docs/PROGRESS.md` contains a final summary, known limitations, and a "Before launch" checklist (legal review, real drug dataset, live AI eval run, R2 bucket, VAPID keys, domain).
