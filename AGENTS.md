# AGENTS.md

Hexabatz is a Turborepo/npm-workspaces monorepo for a collaborative writing app.
Full local setup for the web product = **PostgreSQL + MinIO (Docker) → API
(NestJS, port 3001) → Web (Next.js, port 3000)**, with `packages/ts-shared`
built. Standard commands live in the root `README.md` and `package.json`
scripts; only the non-obvious caveats are captured below.

## Toolchain

- Requires **Node >= 26** / **npm >= 11**

## Services that must be running

- Start Postgres + MinIO: `docker compose up -d` (Postgres :5432, MinIO :9000 /
  console :9001). Realtime hints (SSE) are served by the API itself at
  `GET /api/documents/:id/events`; no extra service is needed.
- Apply DB migrations after Postgres is healthy: `npm run migration:up`.
  Migrations are idempotent; safe to re-run.

## Environment files

- Copy `cp .env.example .env` at the repo root. The API loads it via `../../.env`.
- The web app needs `apps/web/.env.local` with the `NEXT_PUBLIC_*` vars
  (`NEXT_PUBLIC_API_URL=http://localhost:3001`). Create `.env.local` by hand;
  it is gitignored.

## Build / run / test caveats

- **Workspace builds before typecheck / tests:** `shared-assets` (font metrics
  JSON, gitignored), `ts-shared`, and `fixtures` (includes generating
  `long-doc-500p` / `short-book-notes` corpora). Turbo `^build` covers
  shared-assets and fixtures when you `turbo run test` / `typecheck` for
  api/web/e2e. Manual:

```bash
npm run build --workspace=shared-assets
npm run build --workspace=ts-shared
npm run build --workspace=fixtures   # or: npm run gen:fixtures
```

- **iOS:** `npm run build:ios` regenerates UniFFI Swift bindings, XCFramework,
  copies fonts/metrics/Codex colors into gitignored `Resources/`, and generates
  fixture corpora for tests. Validate on a Mac (or Linux DIY SDK); WSL iOS
  builds are broken.
- Fixtures seed: `npm run seed:fixture -- <stem>` (e.g. `long-doc-500p`) with a
  running API, `ENABLE_TEST_FIXTURES set to true`, and `FIXTURES_TOKEN` (clients send
  `x-fixtures-token`).
- Run the dev servers with `npm run dev:api` and `npm run dev:web` (or
  `npm run dev` for all). Source `.env` into the shell first
  (`set -a; . ./.env; set +a`) so both processes see the vars.
- On API boot a **super admin is auto-seeded** only when both
  `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` are set (otherwise skip +
  warn). Newly self-registered users start with `is_approved = false` and
  cannot use the app until an admin approves them — use the seeded super admin
  for end-to-end flows.
- **RTK codegen (`npm run codegen`) needs the API running** at
  `http://localhost:3001/api/docs-json`; never hand-edit
  `apps/web/store/api/generated.ts`. That file is the only generated client
  that stays committed (see `.cursor/rules/no-manual-generated-edits.mdc`).
- **Rust core tests** that load long-doc / short-book corpora: run
  `npm run gen:fixtures` first, or use `npm run test:core` /
  `npm run test:cov:core`.

## Lint / test notes

- `npm run lint` fails at `ts-shared#lint` because `packages/ts-shared` has only
  `eslint.config.base.mjs` (no `eslint.config.mjs`), so ESLint finds no config.
  Lint individual packages directly instead: `npm run lint --workspace=web` /
  `--workspace=e2e` / `--workspace=api`.
- Tests: colocated unit specs per module (see `.cursor/rules/unit-testing.mdc`).
  Core algorithms are tested in Rust (`packages/core`), not re-tested via
  `ts-shared` Vitest. Transversal / browser scenarios live in Playwright
  (`packages/e2e`).
- Coverage: `npm run test:cov` runs Turbo `test:cov` for web and api, then
  `npm run test:cov:core` (`cargo llvm-cov`).

## Ports

web 3000 · api 3001 · postgres 5432 · storybook 6006
