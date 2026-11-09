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
