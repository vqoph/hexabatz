# Shared document core (web / API / native)

- **Status:** Preferred direction in progress — `packages/core` is the **runtime source of truth** for migrated document algos (Cargo package name `hexabatz-core`)
- **Date:** 2026-11-17
- **Preferred stack:** Rust + UniFFI + WASM (agnostic document core)
- **Nest:** Stays forever as HTTP/app layer; **consumer of algos only** — never replace Nest with a Rust HTTP stack

Agents: treat this as the locked direction. Do not invent KMP-as-algo-SoT, Nest rewrite, transpile-to-source, or a third Kotlin hand-port. Verify Rust with `cargo test -p hexabatz-core`.

## Goal

One implementation of document **algorithms**, three (then four) binaries: web WASM, iOS static lib, Android JNI, Nest via WASM. Native UIs call the core; they do not redefine the business rules.

**Agnostic** = the core depends on no UI runtime and no app language. It takes markdown + policy (+ injected text metrics) and returns results (edit window, page breaks, outline, notes, Codex order/views/search/diff, document diff). TipTap, `UITextView`, Compose, and Nest only **call**.

## Current state

`packages/core` (Rust) is the **runtime SoT** for algorithms that live there. `packages/ts-shared` is **not** an algo façade — it keeps wire types, DTO defaults/allowlists, fixtures, thin bookkeeping helpers, app-owned Codex rules (tags, colors, Fabula mutate), and the **typed WASM binding surface** (`WasmCoreApi` + `bindHexabatzCoreWasm` + the bound-instance registry). **Loading** the artifact is platform-specific and belongs to each app, so `ts-shared` stays browser-safe. Call sites load WASM first (their own loader) then call `requireHexabatzCoreWasm()` (typed JSON-boundary helpers live on that API). **No silent TypeScript fallback** when core owns the algorithm.

Font **advance metrics** live in `packages/shared-assets` (generated JSON, committed). Apps load metrics by typography id and pass them into core measure — **no fonts / tables inside the WASM binary**.

**Codex colors** live entirely in `packages/shared-assets/codex/colors.json` (committed): per-token light/dark hex **and** `_rules` (token list, default, layer palettes). TS and Swift derive validity / palette / resolve / after-layer-change from that file; iOS receives a copy via `npm run copy:fonts:ios`. **No color rules inside the WASM / UniFFI binary**.

| Client                   | Relation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web                      | `CoreWasmProvider` in `AppProvider` kicks off `ensureHexabatzCoreWasm` (`apps/web/lib/core-wasm`); UI uses `useHexabatzCoreReady()` then `requireHexabatzCoreWasm()` for edit-window, outline, notes resolve/renumber / **label normalize** / **parse**, **canonical markdown normalize**, **measure**, paginate, plain-preview, typography apply/strip, **page geometry / typography / preview scale / locale**, **document-type capabilities**, chapter emitters, **Codex** (document order, unified views, search ids, diff text). Metrics via static import map (`apps/web/lib/document-layout/font-advance-metrics`); Codex colors via `shared-assets/codex/colors.json`. TipTap note chrome stays in `apps/web/lib/notes`. Fail loud if WASM missing |
| API (`from 'ts-shared'`) | Nest bootstraps `ensureHexabatzCoreWasmNode()` (`apps/api/src/core-wasm`) before listen. Outline, **measure**, and paginate via `requireHexabatzCoreWasm()`. Codex **validate / prune** and optional `createdAt` / `updatedAt` canonicalize stay in Nest (`codex.support.ts`); metrics loaded from disk (`apps/api/.../load-font-advance-metrics.ts` → `shared-assets/metrics/<id>.json`)                                                                                                                                                                                                                                                                                                                                                                  |
| iOS Swift                | UniFFI via required `Vendor/HexabatzCore.xcframework`. Live folio: bundled `Resources/Metrics/<id>.json` → `ffiMeasureMarkdownPageBoxesJson` → `ffiPaginateJson`. Document-type capabilities via bridge `canDocumentHave*`. **Codex** via `HexabatzCoreBridge` (`document_order_ids`, `codex_views`, search, diff text); tags / Fabula nextOrder·reorder / color rules are local Swift. Color JSON from bundled `Resources/Codex/colors.json` (`npm run copy:fonts:ios`). Build fails without the XCFramework — run `scripts/build-ios-core.sh`                                                                                                                                                                                                            |
| Android                  | Not yet. **Must not** hand-port algos to Kotlin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Share vs chrome vs platform limits

| Layer                             | Owns                                                                | Examples                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shared core** (`packages/core`) | Pure functions on markdown + policy + injected metrics              | edit-window; outline; notes resolve/renumber; **Codex** (document order, `codex_views_json` → all + layer/unset id blocks, search ids, diff text); **document_diff**; **canonical markdown normalize**; **note-label normalize**; **chapter marker rewrite/move**; **emitters** (`chapterMarker` / `insertNoteLink`); **parse note links / document chapters**; **inline spans** (`parse_inline_spans`); typography apply/strip; page-layout geometry; **measure**; `paginateDocument` given lines; plain-preview; **document-type capability matrix**. List-thumbnail **block composition** is API-owned (`buildListPreviewBlocks`), not core. |
| **`packages/ts-shared`**          | Types, wire allowlists, WASM registry, local Codex rules            | Nest DTO enums/clamps; `WasmCoreApi`; `findResolvedNote` / `scopeKey`; thin `canDocumentHave*` → WASM; thin **Codex** / **document-diff** wrappers → WASM; **local** tags / Fabula nextOrder·reorder·merge / color rules from `colors.json`; RAKE `suggest-codex-tags`                                                                                                                                                                                                                                                                                                                                                                          |
| **Thin chrome (apps)**            | UI-only transforms                                                  | TipTap note labels (`apps/web/lib/notes`); `DocumentOutlineCache`; edit-window scroll edge chrome; endnotes folio range; Codex UI (post-its, lists) + id→card hydrate; iOS `CodexViews` cache over unified views                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **`packages/shared-assets`**      | OFL fonts, licenses, generator, committed metrics JSON, Codex paint | `metrics/<id>.json` SoT for advances; `codex/colors.json` SoT for hex + `_rules`; `npm run generate:font-metrics`; `copy:fonts:ios`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Platform limits**               | Named differences outside the core or injected                      | UTF-16 at FFI boundary; live editor column ≠ destination measure width (folios remap by `pos`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### Page calc nuance

- **Same page principle** = shared paginator (pure geometry; no DOM) — in Rust.
- **Same page numbers** = same wrap policy **and** the same metrics JSON. Web, API, and iOS inject body metrics from `shared-assets/metrics/<id>.json` plus nested **`codeMetrics`** (JetBrains Mono from `jetbrains-mono.json`) into core measure (V1 = advance sum, no kerning). WASM `measureMarkdownPageBoxes` rejects payloads missing `codeMetrics`.
- TextKit/hyphens stay out of the destination measure/paginate path (editor chrome may still use TextKit for live typing layout).

## Preferred direction: Rust + UniFFI + WASM

| Surface    | Binding                            | Core stays free of |
| ---------- | ---------------------------------- | ------------------ |
| Web        | `wasm-bindgen` / wasm-pack         | React / TipTap     |
| iOS        | UniFFI → Swift                     | UIKit              |
| Android    | UniFFI → Kotlin                    | Compose            |
| API (Nest) | WASM via thin `ts-shared` registry | HTTP / MikroORM    |

## Rejected / out of scope

| Approach                                         | Why not                                                      |
| ------------------------------------------------ | ------------------------------------------------------------ |
| **Transpile → TS / Swift / Kotlin source**       | No production toolchain; three generated sources to maintain |
| **KMP as algo source of truth**                  | Weak corner for Next/TipTap + Nest                           |
| **Compose Multiplatform UI rewrite**             | Share **logic**, not UI                                      |
| **Kotlin hand-port of shared**                   | Third duplicate core — hard rule: no                         |
| **Replace Nest with Rust HTTP**                  | Nest stays                                                   |
| **Silent TS/Swift fallback for migrated slices** | Fail loud; rebuild WASM / XCFramework instead                |
| **Thin TS passe-plats re-exporting core algos**  | Call `requireHexabatzCoreWasm()` (or UniFFI) directly        |

## Rebuild

```bash
# Web + Nest artifacts
bash scripts/build-wasm.sh
# → packages/core/pkg/ + apps/web/public/wasm/

# UniFFI Swift bindings (copy into iOS package Sources)
bash scripts/generate-uniffi-swift.sh

# iOS XCFramework (official: macOS)
bash scripts/build-ios-core.sh
# Linux DIY (unsupported): bash scripts/build-ios-core-linux.sh  # see docs/platform/ios-core-linux-sdk.md

# Font metrics only (no WASM rebuild)
npm run generate:font-metrics

# Copy fonts + metrics + Codex colors.json into iOS Resources
npm run copy:fonts:ios

cargo test -p hexabatz-core
```

### Who loads the WASM artifact

`packages/ts-shared` never loads it: `src/wasm/core-api.ts` only declares the typed
surface, `bindHexabatzCoreWasm()` and the registry `requireHexabatzCoreWasm()`
reads from. Each runtime owns its loading strategy, so nothing platform-specific
(`node:fs`, `document`) reaches the other side's bundle:

| Runtime          | Loader                                       | Source                       |
| ---------------- | -------------------------------------------- | ---------------------------- |
| Browser          | `apps/web/lib/core-wasm`                     | `/wasm/hexabatz_core.js` URL |
| Nest             | `apps/api/src/core-wasm/load-core-wasm-node` | `packages/core/pkg` on disk  |
| Web Vitest specs | `apps/web/lib/__tests__/load-core-wasm-node` | `packages/core/pkg` on disk  |

Nest runs `ensureHexabatzCoreWasmNode()` at bootstrap. Tests that call migrated
algos must `await` their runtime's loader first.

### Who loads font metrics

| Runtime | Loader                                                           | Source                                                               |
| ------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| Nest    | `apps/api/src/app/document/pagination/load-font-advance-metrics` | `shared-assets/metrics/<id>.json` via `fs`                           |
| Web     | `apps/web/lib/document-layout/font-advance-metrics`              | static `import` map from package exports                             |
| iOS     | `FontAdvanceMetricsLoader`                                       | bundled `Resources/Metrics/<id>.json` (via `npm run copy:fonts:ios`) |

Pass metrics into `requireHexabatzCoreWasm().measureMarkdownPageBoxes(...)` (web/API) or UniFFI `ffiMeasureMarkdownPageBoxesJson` (iOS).

### Who loads Codex colors

| Runtime | Loader                                 | Source                                                               |
| ------- | -------------------------------------- | -------------------------------------------------------------------- |
| Web     | `apps/web/lib/codex/codex-card-colors` | static `import` of `shared-assets/codex/colors.json`                 |
| iOS     | `CodexCardColors`                      | bundled `Resources/Codex/colors.json` (via `npm run copy:fonts:ios`) |
| Nest    | `codex.support` / DTO `@IsIn`          | same JSON (tokens for allowlists); no paint                          |

`colors.json` is the single source for hex **and** `_rules` (tokens, default, palettes). Apps never hard-code token tables or hex.

### Codex JSON boundary

Same convention as `notes` and `document_diff`:

- Stateless functions; camelCase JSON in/out; unknown fields ignored on hot-path projections.
- **In core:** `document_order_ids_json`, `codex_views_json` → `{ all, fabulaLayer, fabulaUnset, sjuzhetLayer, sjuzhetUnset }` id lists, `filter_cards_json` → ids, `codex_file_to_diff_text_json` → string.
- Ordering tie-break: missing `order` → `0`, then `createdAt` **string compare** (no date parser in core), then `id`. Clients already write comparable ISO strings; Nest may optionally canonicalize dates on write.
- Apps hydrate ordered ids to rich card types; iOS `CodexViews` caches the unified views result.
- **App-owned (TS + Swift / Nest, not Rust):** tags / normalize, Fabula `nextOrder` / reorder / merge, color rules from `colors.json`, Nest validate/prune. Covered by colocated Vitest / XCTest on each platform.

## What remains in `packages/ts-shared` (and why)

| Kept                                                                                                         | Why                                                                           |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Types + fixture payloads                                                                                     | API DTOs / e2e                                                                |
| Page-layout types + Nest clamp constants; typography id allowlist                                            | DTO validation; layout coerce is core (`resolveDocumentPageLayout`)           |
| `wasm/core-api.ts`: `WasmCoreApi`, bind/registry, typed layout/measure helpers                               | Platform-free binding shape — loaders live in the apps                        |
| Pure helpers (`findResolvedNote`, `scopeKey`); thin `canDocumentHave*` → WASM                                | Cross-app bookkeeping; capability wrappers require loaded core                |
| Thin `codex.ts` wrappers → WASM for order/views/search/diff only; local tags / Fabula / colors; RAKE suggest | Wire + Codex bindings; local rules stay TS; keyword suggest stays out of core |

## Decision

**Core is SoT** for document algos that live there (including measure, page geometry, and Codex document order, unified views, search ids, diff text). Tags, color rules, Fabula mutation helpers, and validate/prune are **app-owned** (TS / Swift / Nest), covered by colocated platform specs — not a second Rust port. Nest and web consume via the WASM load API + injected metrics / Codex colors from `shared-assets`; iOS via UniFFI + bundled metrics and `codex/colors.json` when XCFramework is linked (no TextKit destination measure).
