# Architecture

- **Monorepo**: Turborepo
- **Backend**: NestJS, hexagonal
- **Frontend**: Next.js (App Router)
- **Database**: PostgreSQL + MikroORM (registry, ACL, derived indexes)
- **Auth**: JWT (Passport) + optional Google OAuth
- **Document store**: S3-compatible object storage (MinIO locally / on hub)
  for head + history envelopes; Postgres `document_checkpoints` for the
  timeline
- **Real-time / sync**: SSE endpoint on the API (`GET /api/documents/:id/events`) for lock
  and revision hints; editing lease + `If-Match` / revision stay the server source of
  truth; clients refetch body on hints

## Domain model

See **[document-centric.md](./document-centric.md)** — document-centric markdown:

- **`Document`** is the writing work (tables `documents` / `document_members`, routes `/documents`)
- one markdown file = one writing work
- chapters / notes = markers in the document body (outline derived by parser)
- API mutates files on the server; Swift syncs a local copy later

## Real-time (SSE from the API)

The API itself serves the realtime channel for open editors; there is no extra service
(no hub, no broker):

- Endpoint: `GET /api/documents/:id/events` (Server-Sent Events). Requires document READ
  membership, checked on connect. Web authenticates with the httpOnly session cookie, iOS with
  `Authorization: Bearer <access JWT>`; the API accepts both. The web client uses the native
  `EventSource` with `withCredentials`; when the browser gives up (readyState `CLOSED`), an RTK
  refetch refreshes an expired session and reveals 403 / 404 (stop) before retrying with backoff.
  See [ADR 0001](./adr/0001-sse-instead-of-mercure.md).
- Each `DocumentEventsPublisher` event (use cases publish through that port) is fanned out
  in memory to the subscribers of that document by the `EventEmitterDocumentEventsStream`
  adapter of `DocumentEventsStreamPort` (routing indexed by document id). Messages are
  minimal hints only: `lock.changed` (lease acquire / take-over / release), `updated`
  (revision after a successful save), `created` and `deleted`. No markdown body on the
  stream - peers GET and rehydrate when the revision advances.
- Each default SSE message carries a JSON payload `{ event, id, revision, ... }`. Payloads
  include `actorUserId` and optional `actorClientId` (from `X-Client-Id`). Clients ignore
  only their own client instance (anti-echo); same-user multi-device still receives peer
  updates.
- Clients refetch the document and the lock on every (re)connect, so hints missed while
  disconnected (network drop, API restart) are recovered by resync.
- A heartbeat message with `event: ping` is sent about every 25 seconds to keep proxies
  and idle connections open.
- If the stream is unavailable, clients fall back to lock renew / save errors (423 / 409).

**Scaling:** subscribers live in the memory of a single API instance. Running several API
instances would require a shared bus (for example Redis pub/sub) behind
`DocumentEventsStreamPort`, otherwise a hint would only reach clients connected to the
instance that handled the write.

**Local:** nothing to run besides the API (`docker compose up -d` only starts PostgreSQL and
MinIO).

**Production:** no dedicated service or route. Caddy (vps-hub) just needs the normal `/api*`
proxy to `hexabatz-api:3001`, with response buffering disabled for the SSE stream (for
example `flush_interval -1` on the reverse proxy) and no short idle / response timeout.

## API (`apps/api/src`)

| Layer    | Role                                                             |
| -------- | ---------------------------------------------------------------- |
| `domain` | Entities                                                         |
| `app`    | Use cases + ports (repositories, event publisher, events stream) |
| `api`    | Controllers, DTOs, HTTP                                          |
| `infra`  | Auth, MikroORM repositories, file store, events stream           |

Layering is enforced by `apps/api/src/architecture.spec.ts` (ArchUnitTS: cycles +
dependency direction) and ESLint `no-restricted-imports` in `apps/api/eslint.config.mjs`
(IDE / lint feedback). Nest `*.module.ts` under `app/` may import `infra` for DI wiring.

## Shared document core (`packages/ts-shared` + `packages/core`)

TypeScript package `ts-shared` is imported at runtime by **web** and **API** (wire types + WASM registry). Document algorithms live in Rust `packages/core`. iOS uses UniFFI. See **[shared-core.md](./shared-core.md)**.

## Web (`apps/web`)

| Area          | Role                                  |
| ------------- | ------------------------------------- |
| `app/`        | Routes (library → document editor)    |
| `components/` | UI + outline sidebar, markdown editor |
| `store/`      | Redux, RTK Query (API client)         |
| `providers/`  | App, theme, toast, i18n               |
