# API — unit-test debt / e2e backlog

Documentation of debt from the 2026-11-17 `apps/api` audit. Contract: [`.cursor/rules/unit-testing.mdc`](../../../.cursor/rules/unit-testing.mdc). True HTTP+DB e2e already lives under `packages/e2e/src/api/`.

## 1. PDF parity — Playwright / golden (unit greps removed)

- **Was:** `apps/api/src/infra/document-exchange/pdf/pdf-parity.spec.ts` (deleted) — crossed html + export-layout + pdf-measure + WASM; included `readFileSync` on source.
- **Units kept:** colocated `pdf-measure.spec.ts` / `render-html-to-pdf.spec.ts` (pure measure / pagination); dialogue markup in `markdown-to-html.spec.ts`; CSS asserts in `export-layout.spec.ts`.
- **Suggested Playwright / golden:** export a known fixture to PDF and assert page count / layout parity against a golden (or UI page chrome), without grepping TS sources.

## 2. Real pandoc — fenced as `*.integration.spec.ts`

- **Unit (default `npm run test --workspace=api`):**
  - `pandoc.codec.spec.ts` — mocked routing + helpers only.
  - `export-layout.spec.ts` — pure CSS/geometry + mocked `--reference-doc` / `--css` wiring.
- **Integration (opt-in):** `pandoc.codec.integration.spec.ts` and `export-layout.integration.spec.ts` — real pandoc binary round-trips / OOXML-ODF patches. Run with `npm run test:integration --workspace=api` (`API_TEST_KIND=integration`). Excluded from default Jest `testRegex`.
- **Optional Playwright:** API export/import against fixtures when product coverage is needed beyond the Jest integration fence.

## 3. Google IR conceptual round-trip

- **Was:** `apps/api/src/infra/google/google-exchange.round-trip.spec.ts` (deleted).
- **Units kept:** per-module `exchange-to-google-body.spec.ts`, `google-doc-to-exchange.spec.ts`, `google-structured-write.spec.ts`, plus existing `google-drive-exchange-meta` / layout / html-to-markdown specs.
- **Suggested Playwright / backlog:** full Google Docs import/export round-trip against test fixtures when product coverage is needed; do not reintroduce a multi-module Jest round-trip.

## 4. Colocation / naming — done (Phase 3)

| Spec                                         | Status                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `jwt-from-request.spec.ts`                   | → `jwt-auth.guard.spec.ts`                                                                    |
| DTO `*.dto.spec.ts`                          | **Deleted** — DTOs are not unit-tested; non-trivial coerce → `infra` (see `unit-testing.mdc`) |
| `auth-google-link.use-cases.spec.ts`         | merged into `auth.use-cases.spec.ts`                                                          |
| `google-docs.use-cases.authz` + `.sync-meta` | merged into `google-docs.use-cases.spec.ts`                                                   |
| `codex-suggest-tags.service.spec.ts`         | → `rake-keyword-extractor.spec.ts`; `suggestCodexTags` in ts-shared                           |
| `architecture.spec.ts`                       | **KEEP** — structural ArchUnit exception (not a per-module unit)                              |

## 5. Controller specs removed — logic in app/infra

- **Deleted:** `*.controller.spec.ts` under `apps/api` (delegation-only / Nest adapter tests).
- **Units kept:**
  - `app/document/document-events-sse.spec.ts` — SSE payload map + heartbeat
  - `infra/auth/resolve-refresh-token.spec.ts` — body vs cookie refresh
  - `infra/auth/google-oauth-redirect.spec.ts` — Google login/link redirect URLs
- **Suggested Playwright (when product coverage needed):** document export `Content-Disposition` + import multipart; SSE open + `ping`; auth refresh cookie; Google web/mobile callback redirects.

## Out of scope in this doc

Playwright golden PDF / full Google Docs e2e scenarios remain product backlog items above.
