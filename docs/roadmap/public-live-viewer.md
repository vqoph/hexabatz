# Plan: Public live viewer

Status: **planned**  
Surface: web `/p/[token]` first; API public routes  
Depends on: a shared events bus across API instances (today fan-out is
in-process only; see [ADR 0001](../architecture/adr/0001-sse-instead-of-mercure.md))

## Goal

A visitor who opens a public share link sees the author's saves in near real time, read-only,
with no account.

## Today

- `GET /api/public/documents/:token` returns the document once (`PublicDocumentsController`,
  `DocumentPublicShareUseCases.readPublicByToken`). Unknown or disabled tokens return the same 404.
- The page does not stream: a visitor must reload to see new content.
- The authenticated stream `GET /api/documents/:id/events` requires membership
  (see [ADR 0001](../architecture/adr/0001-sse-instead-of-mercure.md)) and cannot be reused as is.

## Design (to confirm in the spike)

| Topic         | Choice                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Endpoint      | `GET /api/public/documents/:token/events`, no auth, SSE like the member stream                     |
| Identifier    | The share token. The server resolves it to a document id on connect; the id never goes to clients  |
| Payload       | Public-only: `{ event: 'updated', revision }`. No `actorUserId`, `actorClientId`, `lockedBy`       |
| Events        | `updated` and `deleted`. No `lock.changed`: visitors have no use for it and it would leak user ids |
| Revocation    | Disable or rotate must close open public streams (send `share.revoked`, then end the response)     |
| Client reload | On `updated`, refetch `GET /api/public/documents/:token`; coalesce bursts (about 1–2 s window)     |
| Reconnect     | Refetch on every (re)connect, as the editor does. 404 is fatal, other errors back off              |

## Risks

- **Thundering herd.** Every visitor refetches the body after each save, and the body comes from
  S3 on every call. Mitigate with event coalescing, jitter on the client, and an ETag or a short
  server-side cache keyed by revision.
- **Unauthenticated connections.** Needs a cap per IP and per token, and rate limiting.
  Without it a link becomes a cheap way to hold connections open.
- **Privacy.** Public payloads must stay free of user ids and internal document ids.
- **Edge buffering.** The public route needs the same no-buffering treatment as the member
  stream at the reverse proxy.

## Phases

### 1 — Spike

- Public SSE endpoint behind a feature flag, public-only payload, token resolved server-side.
- Page subscribes and refetches on `updated`.

### 2 — Revocation and limits

- Close streams on disable / rotate; per-IP and per-token connection caps.

### 3 — Load shaping

- Coalescing, ETag or revision-keyed cache, visible "live" indicator on the page.

## Out of scope

- Comments, presence, cursors or any visitor writes.
- Live viewers on iOS (the share link is a web page).
