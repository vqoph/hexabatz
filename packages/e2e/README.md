# E2E tests (Playwright)

Package monorepo for API + UI end-to-end tests against the document-centric API.

## Prerequisites

1. Infra: `docker compose -f docker-compose.e2e.yml up -d` (Postgres + MinIO)
   or the regular `docker compose up -d`
2. Install browsers once: `npm run playwright:install --workspace=e2e`

After a schema cutover, reset the e2e DB volume if migrations conflict:

```bash
docker compose -f docker-compose.e2e.yml down -v
docker compose -f docker-compose.e2e.yml up -d
```

Document blobs live in S3-compatible storage (MinIO in local/e2e compose).
Fixture `reset` deletes only rows registered as fixtures (plus their objects),
not the rest of the local database (super-admin, your own documents).

## Commands

```bash
# All E2E (API + UI) — starts Nest + Next via Playwright webServer
npm run test:e2e

# API only / UI only
npm run test:e2e:api --workspace=e2e
npm run test:e2e:web --workspace=e2e

# Reuse servers you already started (ENABLE_TEST_FIXTURES set to true + FIXTURES_TOKEN)
E2E_REUSE_SERVERS=true npm run test:e2e
```

By default E2E uses the same Postgres database as local dev. Fixtures call
`reset` before seeding; that reset is scoped to fixture-registry rows, so
reusing local servers no longer wipes real accounts. Override with
`E2E_DATABASE_URL` if you want a fully isolated database.

## Backend fixtures

Tests POST JSON fixtures to the API:

- `POST /api/test/fixtures` — optional `reset` (fixture rows only), then seed `users` / `documents` / `members`
- `POST /api/test/fixtures/reset` — delete registered fixture users/documents only

Enabled only when `ENABLE_TEST_FIXTURES set to true`, `FIXTURES_TOKEN` is set, the
request sends matching `x-fixtures-token`, and `NODE_ENV` is not `production`
(otherwise 404). Production compose sets `ENABLE_TEST_FIXTURES=false`.

Document fixture shape (see `shared` `FixtureDocument`):

```json
{
  "reset": true,
  "users": [{ "email": "writer@hexabatz.com", "password": "password123" }],
  "documents": [
    {
      "userEmail": "writer@hexabatz.com",
      "title": "My Doc",
      "body": "# Hello\n\n<!-- section: chapter title=\"One\" -->\n"
    }
  ]
}
```

Helper: `src/helpers/fixtures.ts` wraps `loadFixtures` / `resetFixtures` from
the `fixtures` workspace package. Named corpora (file stem → `.md` + `.notes.json`)
are seeded with `seedNamedFixture` from `fixtures`:

```ts
import { seedNamedFixture, LONG_DOC_FIXTURE } from 'fixtures';

await seedNamedFixture(LONG_DOC_FIXTURE, { request, user, reset: true });
```

CLI (API must already be up with `ENABLE_TEST_FIXTURES set to true` and `FIXTURES_TOKEN`):

```bash
FIXTURES_TOKEN=change-me-fixtures-token npm run seed:fixture -- long-doc-500p
```

## UI flow covered

`src/ui/create-document.spec.ts`: login → new document → `/documents/:id` →
insert section (`insert-chapter`) → assert outline (`document-outline`).

Selectors: `document-editor`, `document-sidebar`, `document-outline`,
`document-notes`, `insert-chapter`, `insert-note`, `document-save`.

## Backlog docs

Transversal scenarios that must not return as Vitest/Jest dumps are tracked under
[`docs/README.md`](./docs/README.md) (RTE, web non-RTE, API). Unit contract:
[`.cursor/rules/unit-testing.mdc`](../../.cursor/rules/unit-testing.mdc).
