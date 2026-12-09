# ADR 0001: Serve document events over SSE from the API instead of Mercure

Status: **accepted**  
Date: 2026-11-13

## Context

Open editors need small realtime hints for one document: someone took or released the edit lease,
or a newer revision was saved. Peers then refetch the document. The hints carry no markdown body.

Mercure carried these hints as a separate hub service. In practice the project used it as a
server-to-client fan-out of a few tiny JSON messages, and paid for it with a service in each
compose file, publisher and subscriber JWT keys, CORS directives, a reverse-proxy route, a pinned
`0.x` image (`:latest` is a different protocol), and a token endpoint for clients.

Both web and iOS consume the stream. The app is not published yet, so no old client has to keep
working.

## Decision

The API serves the stream itself: `GET /api/documents/:id/events`.

- **Protocol.** `text/event-stream`. Each real event is a default SSE message whose `data:` is a
  JSON object `{ event, id, revision, title?, actorUserId?, actorClientId?, lockedBy?, lockedAt?,
lockExpiresAt? }` with `event` in `created | updated | deleted | lock.changed`. `deleted` carries
  no revision.
- **Heartbeat.** A message named `ping` with `{}` every 25 s. A first `ping` is sent immediately:
  Nest only commits the SSE headers when the first message is written, so without it clients would
  wait up to 25 s to see the stream open.
- **Authorization.** The same guards as other document routes: `JwtAuthGuard`, then a READ
  policy on the document. Membership is checked once, at connect.
- **Fan-out.** The `DocumentEventsStreamPort` port (`app/document/ports/`) exposes
  `stream(documentId): Observable<ResourceEvent>`. Its adapter `EventEmitterDocumentEventsStream`
  (`infra/events/`) registers four `@OnEvent` listeners once for the whole process, one per
  `document.*` event published by `DocumentEventsPublisher`, and routes each event to the
  subscribers of its document through a `Map<documentId, Set<Subscriber>>`. It binds explicit
  event names, so it does not depend on wildcard mode. The controller only maps events to SSE
  messages and adds the heartbeat.
- **Web client.** `useDocumentEvents` uses the native `EventSource` with `withCredentials: true`:
  the access JWT is in the httpOnly `mt_access` cookie, which the API already accepts (cookies
  make a custom `Authorization` header unnecessary). Network drops are retried by the browser
  itself. A refused connection (non-200) puts the source in `CLOSED` without exposing the status,
  so the hook runs an RTK refetch as a probe: it refreshes an expired session, and a 403 / 404
  stops the stream; otherwise the stream is reopened with exponential backoff (2 s to 30 s).
- **iOS client.** `DocumentEventsClient` streams with `URLSession` and a Bearer token.
- **Resync.** On every (re)connect both clients refetch the document and re-check the lease, so a
  restart or a dropped connection never leaves a peer silently stale.
- **Echo suppression.** Unchanged: `X-Client-Id` is returned as `actorClientId` and each client
  ignores its own events; the same user in another tab or device still receives them.

## Consequences

- One service less to run, configure and secure; no subscriber token endpoint, no hub URL, no
  `MERCURE_*` variables.
- **Single instance only.** The fan-out is in the memory of one process. With several API
  instances, hints would only reach subscribers on the instance that emitted them. Scaling out
  needs a shared bus behind `DocumentEventsStreamPort` (new adapter). The wire format is meant to
  survive that change.
- The number of open streams does not add emitter listeners (always four), so EventEmitter2's
  default limit of 10 listeners per event name is never reached.
- Membership is not re-checked while a stream is open: a member removed mid-stream keeps receiving
  hints until the next reconnect. The hints contain no body, and refetching is still authorized.
- Proxies must not buffer the stream. The reverse-proxy config should flush
  `/api/documents/*/events` immediately (e.g. Caddy `flush_interval -1`).
- Deployment order: ship the app SSE endpoint before removing any previous realtime proxy route,
  or clients lose hints until the new version is live.
- The generated RTK client exposes `streamDocumentEvents`, which RTK Query cannot consume; it is
  unused and the stream is opened with the native `EventSource`.

## Alternatives considered

- **Keep Mercure.** Rejected: the extra service buys nothing for tiny per-document hints; its
  survival of an API restart does not remove the need to resync on reconnect.
- **Polling.** Simplest, but lease take-over and live reading would lag and cost one request per
  client per interval.
- **WebSocket.** Bidirectional capability that this use does not need; it becomes relevant for
  concurrent multi-user editing (not scheduled; see [roadmap Later](../../roadmap/roadmap.md)).
- **Redis pub/sub or PostgreSQL `LISTEN/NOTIFY` from day one.** Right for several instances,
  premature for one; deferred until a shared events bus is needed.
