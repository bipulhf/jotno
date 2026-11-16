# Jotno (যত্ন)

A mobile-first PWA where Bangladeshi families store, review and search their medical records — prescriptions, test reports, bills, pharmacy medicines — and ask questions about them in Bangla or English.

Bun monorepo:

```
apps/web        TanStack Start + React 19 + Tailwind v4 (the PWA)
apps/api        Hono API + background worker
packages/shared zod schemas, types and formatting shared by web and api
packages/db     Drizzle schema, migrations, reference-data seeding
packages/ai     extraction, search, chat and summary providers (live + fake)
e2e             Playwright tests
infra           Docker, nginx and backup files for production
docs            spec, design, architecture, progress and decisions
```

## Requirements

- [Bun](https://bun.sh) 1.3 or newer
- Docker (with Compose), running

## Run locally

```sh
bun install
bun run dev
```

`bun run dev` starts Postgres, a local S3 (SeaweedFS) and a mail catcher (Mailpit) in Docker, applies migrations, seeds reference data, then runs the API (with watch), the worker and the web app (Vite HMR).

- App: http://localhost:3000
- API: http://localhost:3001/api/health
- Caught emails: http://localhost:58025

There are no demo accounts: sign up with any 11-digit `01…` mobile number. AI and push run on built-in stand-ins (`AI_PROVIDER=fake`, `PUSH_MODE=sink`), so no API keys are needed.

### Platform admin

```sh
PLATFORM_ADMIN_PHONE=01700000000 PLATFORM_ADMIN_PASSWORD='choose-a-strong-one' bun run admin:ensure
```

Then log in with that number and open `/admin`.

### Real AI and push

Copy `.env.example` to `.env` and fill in:

- AI: `AI_PROVIDER=live`, `OPENAI_API_KEY`, `OPENAI_EXTRACTION_MODEL`, `OPENAI_SMALL_MODEL`, optionally `OPENAI_CHAT_MODEL`
- Push: `PUSH_MODE=webpush` and the `VAPID_*` keys

Live AI and real push have not been exercised yet; see "Known limitations" in `docs/PROGRESS.md`.

### Production-like stack on your machine

The production containers, with local S3 and mail standing in for Cloudflare R2 and SMTP:

```sh
cp infra/prodlike.env .env.production
docker compose -f infra/docker-compose.prod.yml -f infra/docker-compose.prodlike.yml --env-file .env.production up -d --build
```

App at http://localhost:3000. For a real server, follow `docs/08-deployment.md`.

## Commands

| Command                                      | What it does                                                                      |
| -------------------------------------------- | --------------------------------------------------------------------------------- |
| `bun run dev`                                | Local dev stack (above)                                                           |
| `bun run verify`                             | Typecheck, lint, contrast, unit, web, API and e2e tests — the full gate           |
| `bun run typecheck` / `bun run lint`         | TypeScript / Biome                                                                |
| `bun run test:unit`                          | Unit tests (`packages/*`, `apps/api/src`)                                         |
| `bun run test:web`                           | Web component tests                                                               |
| `bun run test:api`                           | API integration tests (starts its own test database)                              |
| `bun run test:e2e`                           | Playwright e2e across mobile-chrome, mobile-safari, desktop-chrome, small-android |
| `bun run ux:shots`                           | Screenshots of every screen for UX review                                         |
| `bun run lhci`                               | Lighthouse CI with the project thresholds                                         |
| `bun run build`                              | Production build of web and API                                                   |
| `bun run db:generate` / `bun run db:migrate` | Generate / apply Drizzle migrations                                               |
| `bun run db:seed:reference`                  | Seed EPI schedule, lab catalog, drug sample                                       |
| `bun run admin:ensure`                       | Create or update the platform admin                                               |

## Docs

- `docs/01-product-spec.md` — features and rules (source of truth)
- `docs/02-ux-design.md` — design system and screens
- `docs/03-architecture.md` — stack, security, PWA, jobs
- `docs/04-data-model.md` — tables
- `docs/05-ai-pipeline.md` — extraction, search, chat, fake providers
- `docs/06-testing.md` — test layers and gates
- `docs/07-phases.md` — build phases
- `docs/08-deployment.md` — VPS + R2 deployment
- `docs/PROGRESS.md` — status, test counts, known limitations, "Before launch" checklist
- `docs/DECISIONS.md` — decisions log
- `docs/glossary-bn.md` — Bangla terms used across the app

This repository was built phase by phase from the spec with Claude Code; `CLAUDE.md` and `KICKOFF_PROMPT.md` hold the build instructions.
