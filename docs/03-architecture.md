# 03 — Architecture

## 1. Stack (fixed decisions)

| Layer | Choice | Notes |
|---|---|---|
| Runtime / package manager | **Bun** (latest stable 1.x) | Bun workspaces monorepo |
| Frontend | **TanStack Start** (React 19, TanStack Router, file-based routes) | Selective SSR: public pages SSR; `/app/**` and `/admin/**` client-rendered (`ssr: false`) for simpler offline + app lock |
| Data fetching | TanStack Query | Persisted query cache for offline (see §8) |
| Styling | Tailwind CSS v4 + CSS variables (tokens in `02-ux-design.md`) | shadcn/ui (Radix) restyled, Vaul drawers, Sonner toasts, Lucide icons |
| Forms | react-hook-form + zod (schemas shared from `packages/shared`) | |
| Charts | Recharts (lazy-loaded) | |
| Backend API | **Hono** on Bun | Typed RPC client (`hono/client`) consumed by the web app |
| Database | **PostgreSQL 16 + pgvector + pg_trgm** | Drizzle ORM + drizzle-kit migrations |
| Background jobs | Postgres-backed job table + worker process (no Redis) | `FOR UPDATE SKIP LOCKED` |
| Object storage | S3-compatible (Cloudflare R2 in production, MinIO in dev/test) | `@aws-sdk/client-s3` + presigner |
| Image processing | `sharp` (worker), `pdftoppm` from poppler-utils (worker container) | |
| Push | Web Push (VAPID) via `web-push` library | |
| Email | SMTP via `nodemailer` (Mailpit in dev/test) | Only for email verification + password reset |
| AI | OpenAI (document extraction, embeddings, chat answers, reranking, thread titles, share summaries) | Provider interfaces + deterministic fake provider for tests (`05-ai-pipeline.md`) |
| Lint/format | **Biome** | |
| Tests | `bun test` (backend & packages), Vitest + Testing Library (web), Playwright (e2e) + `@axe-core/playwright`, Lighthouse CI | See `06-testing.md` |

Verify current package APIs against their docs before use (TanStack Start evolves quickly). If a library choice proves unworkable, pick the closest alternative and record it in `DECISIONS.md`.

## 2. Repository layout

```
jotno/
├─ CLAUDE.md
├─ docs/                      ← these specs + PROGRESS.md + DECISIONS.md
├─ apps/
│  ├─ web/                    ← TanStack Start app (PWA)
│  │  ├─ src/routes/          ← file-based routes (public, /app, /admin)
│  │  ├─ src/components/      ← ui/ (design system), feature components
│  │  ├─ src/features/        ← records, review, ask, family, reminders, share, emergency, settings, admin
│  │  ├─ src/lib/             ← api client, query keys, offline store, app-lock, push, image utils
│  │  ├─ src/i18n/            ← bn.json, en.json, i18n runtime
│  │  ├─ src/styles/          ← tokens.css, globals.css
│  │  ├─ src/sw/              ← service worker source (TypeScript)
│  │  └─ public/              ← icons, fonts, manifest assets
│  └─ api/
│     ├─ src/index.ts         ← HTTP server entry (Hono)
│     ├─ src/worker.ts        ← job worker + scheduler entry
│     ├─ src/routes/          ← one router per domain
│     ├─ src/services/        ← domain logic (no HTTP types)
│     ├─ src/jobs/            ← job handlers
│     ├─ src/auth/            ← sessions, password, guards, rate limit
│     ├─ src/authz/           ← visibility & permission helpers (single source of truth)
│     ├─ src/storage/         ← S3 wrapper
│     ├─ src/push/            ← web push + test sink
│     └─ src/test-routes/     ← test-only endpoints (mounted only when TEST_ROUTES=1)
├─ packages/
│  ├─ db/                     ← Drizzle schema, migrations, seed scripts, seed data
│  ├─ shared/                 ← zod schemas, types, enums, phone/digits/date utils, dose-pattern parser, unit conversion
│  └─ ai/                     ← provider interfaces, OpenAI/fake impls, prompts, JSON schemas, reading eval
├─ e2e/                       ← Playwright tests, fixtures (synthetic documents), helpers
├─ infra/
│  ├─ docker-compose.dev.yml  ← postgres(pgvector), minio, mailpit
│  ├─ docker-compose.test.yml
│  ├─ docker-compose.prod.yml ← postgres, api, worker, web (+ optional minio)
│  ├─ Dockerfile.api / Dockerfile.web
│  └─ nginx/jotno.conf
└─ scripts/                   ← dev helpers, contrast checker, icon generator, ux screenshot runner
```

## 3. Runtime topology

```
Browser (PWA + service worker)
   │  https://jotno.example
   ▼
Nginx (TLS, gzip/brotli, security headers, client_max_body_size 2m)
   ├─ /api/*  → api:3001   (Hono, Bun)
   └─ /*      → web:3000   (TanStack Start server, Bun)

api ──► PostgreSQL (pgvector)
 │  └─► S3/R2 (presigned URLs only; browser uploads/downloads directly)
 │  └─► OpenAI (only from worker & chat endpoint)
worker ──► same DB/S3/AI; runs jobs + every-minute scheduler tick
```

- Same origin for web and API → cookies are first-party, no CORS for the API.
- The object storage bucket has CORS allowing PUT/GET from the app origin only.
- In dev, Vite proxies `/api` to `localhost:3001`.
- Single instance of each process in production (4 GB VPS). Memory limits: postgres 1 GB, api 384 MB, worker 512 MB, web 256 MB.

## 4. API design
- REST-ish JSON under `/api/v1`, grouped by domain: `auth`, `me`, `family`, `members`, `records`, `uploads`, `review`, `episodes`, `drugs`, `labs`, `medicines`, `spending`, `vaccines`, `reminders`, `push`, `search`, `chat`, `shares`, `emergency`, `plan`, `payments`, `export`, `admin/*`, `public/*` (share & emergency pages).
- All request bodies/queries validated with zod (`@hono/zod-validator`); schemas live in `packages/shared` and are reused by forms.
- Errors: `{ error: { code: "SNAKE_CASE_CODE", message: "dev message", field?: "name" } }` with proper HTTP status. The web app maps `code` → translated message. Never leak stack traces.
- Pagination: cursor-based (`?cursor=&limit=`), `limit` max 50.
- Chat answers stream via **Server-Sent Events** (`text/event-stream`) with events: `delta`, `citation`, `chart`, `done`, `error`.
- Upload/extraction status: client polls `GET /review/inbox` every 3 s while items are processing (simple, robust behind nginx); stop polling when none are processing or app is hidden.
- Idempotency: mutations that create things (uploads confirm, payment request, share create) accept an `Idempotency-Key` header; store keys for 24 h.

## 5. Authentication & authorization

### 5.1 Sessions
- Passwords: `Bun.password.hash` (argon2id). Never log passwords or tokens.
- Session token: 32 random bytes (base64url) in cookie `jt_sid` — `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=30d`. DB stores `sha256(token)` only. Sliding expiry: extend when `last_seen_at` is older than 1 day.
- CSRF: SameSite=Lax + every non-GET request must carry header `X-Jotno: 1` and a matching `Origin` (reject otherwise).
- `must_change_password` gate middleware: blocks all routes except `POST /auth/change-password`, `POST /auth/logout`, `GET /me`.
- Login rate limiting: in-memory sliding window (single process) keyed by phone and IP (`01-product-spec.md` §3.10). Also limit: password reset requests 3/hour/phone, sign-ups 10/hour/IP, chat 30/min/user, uploads 60/hour/user.
- Session list derives a device label from the User-Agent (e.g., `ua-parser-js`).

### 5.2 Authorization — one module, tested exhaustively
`apps/api/src/authz/` exports the only functions allowed to build record/member queries:

- `ctx = await loadActor(sessionUserId)` → `{ userId, familyId, memberId, role, isPlatformAdmin }`.
- `visibleRecordsWhere(ctx)` → Drizzle SQL condition:
  `records.family_id = ctx.familyId AND (records.visibility = 'family' OR records.member_id = ctx.memberId)` **AND** `records.status IN ('confirmed','file_only')` unless explicitly requesting drafts.
- `canEditRecord(ctx, record)`, `canManageMember(ctx, member)`, `canSetPrivate(ctx, record)` etc. mirror the permission table in `01-product-spec.md` §3.6.
- Every service that touches records, lab results, medicines, bills, search chunks, episodes, shares **must** apply `visibleRecordsWhere` (derived tables carry `family_id`, `member_id`, `visibility` denormalized from the record so search/aggregation can filter without joins; keep them in sync in the same transaction when visibility changes).
- Not found and not allowed both return **404** (don't reveal existence).
- Platform admin endpoints never read records, files, lab results, medicines, chats or shares. Enforced by code review rule + a test that greps `apps/api/src/routes/admin` for imports of those tables.

## 6. File storage
- Key format: `f/{familyId}/{recordId}/{fileId}/{variant}.{ext}` where variant ∈ `original`, `preview` (WebP 1280 px), `thumb` (WebP 320 px). Member photos: `m/{memberId}/{fileId}/avatar.webp`. Exports: `x/{exportId}.zip`. Keys are opaque; moving a member to another family does **not** move objects (DB references are authoritative).
- **Upload flow**: `POST /uploads/init` with `{memberId, files:[{name,size,mime}], grouping:'one'|'separate', typeHint}` → server checks permissions, storage quota, mime (jpeg/png/webp/heic→rejected with guidance if not convertible client-side, pdf) and size, creates draft record(s) with status `uploading`, returns presigned PUT URLs (5-min expiry, `Content-Type` + `Content-Length` bound). Browser PUTs directly. Then `POST /uploads/complete` → server `HEAD`s each object to verify size, sets status `processing` and enqueues `process_upload`.
- **Download**: `GET /files/:fileId/url?variant=preview` → authz check → presigned GET (5 min). Service worker caches preview/thumb responses by fileId+variant (not by signed URL) — see §8.
- Server-side encryption: R2 encrypts at rest by default; for MinIO enable SSE in prod compose if used.
- Orphan cleanup job deletes objects for drafts stuck in `uploading` for > 24 h and for deleted records.
- Storage accounting: `families.storage_bytes` updated transactionally on complete/delete (original + variants).

## 7. Background jobs
`jobs` table (`04-data-model.md`). Worker loop: keeps up to N=3 jobs running, claiming more as slots free (`WHERE status='queued' AND run_at <= now() ORDER BY priority, run_at FOR UPDATE SKIP LOCKED`, looking again every 1 s when idle). Each job runs with a time limit (2 min by default, 8 min for the two jobs that read a document); past it the handler's `AbortSignal` fires so its work stops before the retry. Every limit stays below the 10 min after which a `running` job counts as lost with its worker. On failure retry with exponential backoff (30 s, 2 min, 10 min) up to `max_attempts` (3), then `failed` (visible in admin → Jobs with Retry).

Job types:
| Type | What it does |
|---|---|
| `process_upload` | rasterize PDFs, make previews/thumbs, then (if AI quota & consent) call extraction; set `needs_review`/`failed`/`file_only`; push "ready to check" |
| `index_record` | build search chunk text + embedding for a confirmed record (re-run on edit/visibility change); the text is saved even when the embedding service is down |
| `reindex_missing` | hourly: queue `index_record` for searchable records with no search text or no vectors |
| `reminder_tick` | scheduled every minute by the worker's scheduler: find due reminder occurrences (idempotent via unique `(reminder_id, scheduled_for)`), send push to recipients' subscriptions |
| `share_summary` | generate doctor summary (OpenAI, the chat model) |
| `build_export` | create ZIP, upload, notify |
| `plan_expiry` | daily 09:00 Asia/Dhaka: expiry warnings, downgrade after grace |
| `cleanup` | hourly: orphan objects, expired shares' cached data, expired exports, old idempotency keys, revoked sessions > 30 days |
| `move_member` | heavy part of leave/remove (re-scope reminders, revoke shares) — runs inside one DB transaction |

The scheduler uses Postgres advisory lock so only one worker schedules ticks even if accidentally started twice.

## 8. PWA & service worker
- **Known issue**: `vite-plugin-pwa` has reported incompatibilities with TanStack Start production builds. Use a **custom service worker** (`apps/web/src/sw/sw.ts`) bundled in a post-build step (esbuild or Serwist/Workbox modules, injecting the precache manifest from the client build output). Serve at `/sw.js` with `Cache-Control: no-cache` and `Service-Worker-Allowed: /`. Verify in e2e that it registers and the app loads offline.
- Web App Manifest `/manifest.webmanifest`: name "Jotno — যত্ন", short_name "Jotno", start_url `/app?source=pwa`, display `standalone`, theme_color `#0B6672`, background_color `#F7FAF9`, icons from `docs/assets` (192, 512, maskable 512), `lang` bn, shortcuts: "Scan document" (`/app?add=scan`), "Ask" (`/app/ask`).
- iOS: `apple-touch-icon` 180, `apple-mobile-web-app-capable`, status bar style, splash not required.
- Caching strategy:
  - App shell, JS/CSS chunks, fonts, icons → precache (versioned).
  - Navigations under `/app` → network-first (3 s timeout) falling back to cached app shell.
  - `GET /api/v1/emergency/cards` and `GET /api/v1/records/:id` (recently viewed) → stored in **IndexedDB** by the app (not SW HTTP cache) through a small offline store (`idb-keyval` or `idb`) with an LRU of 30 records; TanStack Query persister reads from it when offline.
  - File previews/thumbs → SW cache `jt-files-v1`, keyed by `fileId:variant` (the app requests `/api/v1/files/:id/raw?variant=thumb` which redirects to the signed URL; SW stores the final response under the stable key), LRU 60 entries.
  - Everything is wiped on logout / lock-out (`caches.delete`, IndexedDB clear, `postMessage` to SW).
- Offline upload queue: images/PDF blobs + metadata in IndexedDB; drained on `online` event or app start; visible indicator.
- Update flow: when a new SW is waiting, show a non-blocking toast "Update available — Refresh" (never auto-reload mid-task).
- Push: SW handles `push` (show notification with icon, badge, tag per reminder to collapse duplicates, `data.url`) and `notificationclick` (focus existing client or open URL). "Snooze 15 min" action posts to `/api/v1/reminders/:id/snooze` with a short-lived signed token embedded in the payload.

## 9. App lock (client-side)
- PIN stored as PBKDF2-SHA256 (210k iterations, random salt) hash in IndexedDB, plus a server-side flag `app_lock_enabled` per session for the session list.
- Biometric: WebAuthn platform authenticator registered per device (`navigator.credentials.create`, `authenticatorAttachment: 'platform'`, `userVerification: 'required'`); verification is local (challenge generated client-side) since this only gates the UI; document this limitation.
- Lock trigger: `visibilitychange` hidden timestamp; on visible, compare with lock timeout.
- While locked: render only the lock screen; TanStack Query paused; no data rendered underneath (avoid content flash — lock check happens before the app shell mounts on cold start).
- 5 failed PINs → call logout, wipe local data.

## 10. Internationalisation
- Lightweight runtime (e.g. `use-intl` or a small custom ICU formatter with `intl-messageformat`) — choose one, record in DECISIONS.
- Locale stored in `users.locale` and a `jt_lang` cookie (for SSR public pages); `<html lang>` updated.
- Shared formatters in `packages/shared/src/format.ts` (`02-ux-design.md` §7).

## 11. Security checklist (enforced in phase 9 and by tests where possible)
- Security headers via nginx and Hono middleware: CSP (self + bucket origin for `img-src`/`connect-src`; no inline scripts except hashed), HSTS, `X-Content-Type-Options`, `Referrer-Policy: same-origin` (public share/emergency pages: `no-referrer`), `Permissions-Policy` (camera=self), `frame-ancestors 'none'`.
- Public pages `/s/*`, `/e/*` send `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`.
- Share/emergency tokens: 22-char base64url from 16 random bytes; store sha256 of share tokens; emergency token stored as-is (needed to render QR) but rotatable.
- Logs: structured JSON (pino-style). Redact phones (keep last 3 digits), emails, tokens, document content, AI prompts/answers. Never log request bodies of record/chat endpoints.
- AI calls: send only what's needed; disable provider-side storage where the API offers a flag (e.g. OpenAI `store: false`); include no user identifiers beyond an opaque hashed family id if an API asks for a `user` field.
- Dependency audit (`bun audit` or equivalent) in CI; no `dangerouslySetInnerHTML` except the sanitized markdown renderer for chat (DOMPurify).
- Uploaded files are never served from the app origin (always signed bucket URLs with `Content-Disposition` set) to avoid stored XSS via SVG/HTML — only JPEG/PNG/WebP/PDF accepted, verified by magic bytes in the worker.

## 12. Configuration (`.env`)
```
NODE_ENV=development|test|production
APP_URL=https://jotno.example
DATABASE_URL=postgres://jotno:jotno@localhost:5432/jotno
S3_ENDPOINT=http://localhost:9000
S3_REGION=auto
S3_BUCKET=jotno
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_PUBLIC_ENDPOINT=            # endpoint the browser uses for presigned URLs if different
SMTP_URL=smtp://localhost:1025
MAIL_FROM="Jotno <no-reply@jotno.example>"
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:admin@jotno.example
AI_PROVIDER=fake|live            # fake = deterministic fixtures, no network
OPENAI_API_KEY=
OPENAI_EXTRACTION_MODEL=         # current OpenAI flagship vision model; check docs at build time
OPENAI_SMALL_MODEL=              # cheaper model for query parsing / name matching
OPENAI_EXTRACTION_EFFORT=medium  # reasoning effort for document reading; none = model without reasoning
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536
OPENAI_CHAT_MODEL=               # chat and summaries until the admin picks one; empty = OPENAI_EXTRACTION_MODEL
PUSH_MODE=webpush|sink           # sink = store notifications in DB (tests)
TEST_ROUTES=0|1                  # only honoured when NODE_ENV=test
PLATFORM_ADMIN_PHONE=01XXXXXXXXX
PLATFORM_ADMIN_PASSWORD=change-me-on-first-login
LOG_LEVEL=info
```
`packages/shared/src/env.ts` validates env with zod at startup and fails fast with a readable message. If `AI_PROVIDER=live` but keys are missing, the server starts, logs a warning, and AI features show "AI is not configured" — the app keeps working (uploads become `file_only`).

## 13. Test-only routes (`TEST_ROUTES=1` and `NODE_ENV=test` only — double-guarded, plus a startup assertion that they are off in production)
- `POST /api/__test/reset` — truncate all tables, reseed reference data.
- `POST /api/__test/seed` — create scenario fixtures (`{scenario: "family_with_records"}` …).
- `POST /api/__test/clock` — set/advance a fake "now" used by the scheduler, quotas, expiry logic (all code reads time through `clock.now()`).
- `GET /api/__test/notifications?userId=` — read push sink.
- `GET /api/__test/emails?to=` — read Mailpit via its API.
- `POST /api/__test/run-jobs` — synchronously drain the job queue (deterministic e2e).
