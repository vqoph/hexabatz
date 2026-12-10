# Hexabatz

A modern writing application, inspired by the infinite monkey theorem.

## Architecture

- **Monorepo**: Turborepo
- **Backend**: NestJS (TypeScript) with hexagonal architecture
- **Frontend**: Next.js (TypeScript)
- **Database**: PostgreSQL with MikroORM
- **Auth**: JWT (Passport) + optional Google OAuth
- **Live hints**: API Server-Sent Events for edit lease and document revisions

## Project Types

- **story**: Classic structure with chapters and passages (novel/roman)
- **short-story**: No chapters, passages directly linked to project (for short stories)
- **poetry**: Poems and notes only

## Getting Started

### Prerequisites

- Node.js >= 26.0.0
- npm >= 11.0.0
- Docker and Docker Compose (for PostgreSQL and MinIO)

### Installation

```bash
# Install dependencies
npm install

# Copy root environment file (contains all shared variables)
cp .env.example .env

# Create frontend local environment (frontend-only variables)
mkdir -p apps/web
cat > apps/web/.env.local <<'EOL'
NEXT_PUBLIC_API_URL=http://localhost:3001
EOL

# Copy app-specific environment examples (optional, for overrides)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# Start services (PostgreSQL, MinIO)
docker-compose up -d

# Run migrations
npm run migration:up

# Start development servers
npm run dev
```

**Note**:

- The root `.env` file contains all shared environment variables (database, JWT, storage, etc.).
- `apps/web/.env.local` contains frontend-only variables (NEXT*PUBLIC*\*). This file is git-ignored and used only for local frontend development.
- App-specific `.env` files can be used to override values if needed.

### Secrets before any exposure

`.env.example` values are placeholders. Before opening the API beyond your machine
(or sharing a `.env`):

- Generate a strong `JWT_SECRET` and `SUPER_ADMIN_PASSWORD`
- Set a unique `FIXTURES_TOKEN` only for local/e2e; keep fixtures disabled in prod
- Never commit real OAuth client secrets or storage keys

See [SECURITY.md](./SECURITY.md).

### Self-hosting (generic)

Local compose (`docker-compose.yml`) is enough for development. For a personal
or production-like host:

1. Build the API and web images from the Dockerfiles under `apps/*/Dockerfile`
2. Run Postgres + an S3-compatible store (MinIO works) reachable from the API
3. Provide a `.env` with real secrets, then reverse-proxy HTTPS to the web/API
4. Point OAuth redirect URIs at your public HTTPS hostnames

This repository does **not** ship a vendor-specific production compose or
remote-deploy scripts.

### Google OAuth (optional)

Email/password auth works without Google. To enable **Continue with Google** and **Google Docs sync**:

1. Open [Google Cloud Console](https://console.cloud.google.com/) → create or select a project.
2. **APIs & Services → Library**: enable **Google Docs API** and **Google Drive API**.
3. **APIs & Services → OAuth consent screen**: configure an app (External is fine for local/testing). Add scopes for email, profile, Google Docs, and Drive (`drive.readonly`, `drive.file`). Add your Google account as a test user while the app is in Testing.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URIs: `http://localhost:3001/api/auth/google/callback`
5. Copy the client ID and secret into the root `.env`:

```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3001/api/auth/google/callback
# Optional — encrypts stored Google refresh tokens (defaults to JWT_SECRET)
# GOOGLE_TOKEN_ENCRYPTION_KEY=a-long-random-secret
# Mobile deep link after Drive/Docs link (default below)
# GOOGLE_MOBILE_LINK_REDIRECT_URL=hexabatz://auth/google/link
```

6. Restart the API and run migrations (`npm run migration:up`).

**Login flow:** web → `GET /api/auth/google` → Google → callback → redirects to `http://localhost:3000/auth/google/callback#accessToken=...&refreshToken=...`. When Google returns a refresh token, Drive/Docs is linked automatically.

**Link Drive/Docs (already logged in):**

- Web: `GET /api/auth/google/link` with `Authorization: Bearer <accessToken>` → Google consent → redirects to `http://localhost:3000/integrations/google/link?linked=1`
- Mobile: `GET /api/auth/google/link?client=mobile&accessToken=<jwt>` (for `ASWebAuthenticationSession`) → redirects to `hexabatz://auth/google/link?linked=1`

**Sync API (JWT required):**

- `GET /api/integrations/google/status` → `{ linked, email? }`
- `DELETE /api/integrations/google` → unlink
- `GET /api/integrations/google/docs` → list Docs (`id`, `name`, `modifiedTime`, `linkedDocumentId?`)
- `POST /api/integrations/google/sync` → `{ items: [{ googleFileId, direction?, documentId? }] }` with `direction` ∈ `google_to_app` | `app_to_google` | `newest` (default `newest`)

Localhost does **not** require HTTPS. Production needs HTTPS redirect URIs and matching `FRONT_BASE_URL` / `GOOGLE_CALLBACK_URL`.

### Development

Public OSS remote is `public` (`vqoph/hexabatz`); do not maintain a second clone.

```bash
# Start all services
npm run dev

# Start only API
npm run dev:api

# Start only frontend
npm run dev:web

# Run tests (colocated per-module units; see .cursor/rules/unit-testing.mdc)
npm run test

# Unit coverage (web + api via Turbo, then core via cargo llvm-cov; no thresholds yet)
npm run test:cov
# Or per package: npm run test:cov -- --filter=web | --filter=api | npm run test:cov:core

# Run E2E tests (API + UI Playwright in packages/e2e)
npm run test:e2e

# Install Playwright browsers (first time)
npm run playwright:install --workspace=e2e

# Storybook (component catalog)
npm run storybook

# Component tests (Storybook + Playwright test-runner)
npm run test:storybook

# Lint
npm run lint
```

## Project Structure

```
apps/
├── api/          # NestJS backend
├── web/          # Next.js frontend (+ Storybook)
├── ios/          # SwiftUI iOS client (SwiftPM + xtool)
└── android/      # Android Compose shell

packages/
├── e2e/              # Playwright E2E (API + UI) + fixture helpers
├── shared/           # Shared TypeScript types and document algorithms
└── core/             # Shared Rust document core (Cargo: hexabatz-core; UniFFI + WASM)
```

### iOS app (`apps/ios`)

SwiftUI client (iOS 17+) that uses the same NestJS API. Requires [xtool](https://github.com/xtool-org/xtool) (and a device/signing setup).

```bash
# Expose API URL for a phone on the same Wi‑Fi (writes gitignored SecretsLocal.swift)
npm run setup:ios-lan

# Then on the device host:
cd apps/ios && xtool dev
```

The API binds `HOST=0.0.0.0` by default so LAN clients can connect. See [apps/ios/README.md](./apps/ios/README.md) for firewall, health checks, and `xtool` details.

See [packages/e2e/README.md](./packages/e2e/README.md) for fixture usage and E2E env vars.

## Versioning and releases

Product version is a single semver in [`version.txt`](./version.txt) (and mirrored in
[`.release-please-manifest.json`](./.release-please-manifest.json)). Workspace
`package.json` / `Cargo.toml` versions are frozen at `0.0.0` placeholders — they are
**not** the product version and must stay at `0.0.0`.

- **Commits:** Conventional Commits (`feat`, `fix`, `perf`, …). Prefer merge commits (or
  rebase) so individual commit messages reach `main` for release-please.
- **Release PR:** [release-please](https://github.com/googleapis/release-please) runs on
  `main`, opens a `chore(main): release …` PR that bumps `version.txt` and regenerates
  the changelog. Merging it creates the git tag `vX.Y.Z` and a GitHub Release.
- **Runtime:** set `APP_VERSION` from `version.txt` in your deploy environment;
  `GET /api/health` returns it.
- **Pre-1.0:** majors never auto-bump past `0`; ship `1.0.0` manually when going to real
  production (`Release-As: 1.0.0`).
- **Branches:** feature → `develop` (squash OK) → `main` (**merge commit**, not squash, so
  release-please sees individual commits). After each release, **back-merge `main` into
  `develop`** to avoid conflicts on `version.txt`.
- **GitHub setting:** enable _Allow GitHub Actions to create and approve pull requests_
  (Settings → Actions → General) so release-please can open its PR with `GITHUB_TOKEN`.

## Documentation

See [docs/README.md](./docs/README.md) for the full index.

- [Architecture](./docs/architecture/overview.md) — monorepo overview
- [Document-centric model](./docs/architecture/document-centric.md) — domain & storage
- [Shared document core](./docs/architecture/shared-core.md) — `ts-shared` + Rust `core` / UniFFI
- [Editor markdown subset](./docs/editor/markdown-subset.md) — canonical WYSIWYG contract
- [Edit window](./docs/editor/edit-window.md) — sliding mount for long docs (`packages/core`)
- [iOS core on Linux](./docs/platform/ios-core-linux-sdk.md) — unsupported DIY cross-build
- [Roadmap](./docs/roadmap/roadmap.md) — planned work and feature plans

## License

[MIT](./LICENSE)

See also [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md).
