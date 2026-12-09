# packages/core

Agnostic Rust document algorithms for Hexabatz (edit-window, pagination, outline, notes, Codex order/views/search/diff, document diff, typography ids).

**Naming:** folder is `packages/core` (alongside `packages/ts-shared`). Cargo `[package] name` is `hexabatz-core` and `[lib] name` is `hexabatz_core` so UniFFI / `wasm-pack` / `-p hexabatz-core` keep working without colliding with Rust’s `core` crate.

## Modules (selected)

| Module          | Purpose                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| `edit_window`   | Sliding markdown window for long docs                                                                       |
| `outline`       | Chapter / heading outline                                                                                   |
| `notes`         | Resolve / renumber / parse note links                                                                       |
| `codex`         | Document order, unified views (`all` + Fabula / Sjuzhet layer and unset id blocks), search (ids), diff text |
| `document_diff` | Line-oriented history diff                                                                                  |
| `page_layout`   | Measure + paginate (metrics injected from `shared-assets`)                                                  |
| `document_type` | Capability matrix (`can_document_have_*`)                                                                   |

### Codex exports

JSON-boundary surface (snake_case Rust / UniFFI / WASM; camelCase payloads):

| Export                         | Result                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `document_order_ids_json`      | ordered card ids                                                                 |
| `codex_views_json`             | `{ all, fabulaLayer, fabulaUnset, sjuzhetLayer, sjuzhetUnset }` ordered id lists |
| `filter_cards_json`            | matching card ids                                                                |
| `codex_file_to_diff_text_json` | normalized diff text                                                             |

Ordering: missing `order` → `0`, then `createdAt` **string compare** (no date parser), then `id`.

**Not in this crate:** tags / normalize, Fabula `nextOrder` / reorder / merge, color tokens & palettes, validate / prune. Those live in TypeScript and Swift (Nest owns validate/prune), with colocated Vitest / XCTest. Codex paint + `_rules` SoT: `packages/shared-assets/codex/colors.json`.

## Features

| Feature   | Purpose                               |
| --------- | ------------------------------------- |
| (default) | Host library + unit/integration tests |
| `uniffi`  | iOS / Android FFI (`src/ffi.rs`)      |
| `wasm`    | Web `wasm-bindgen` (`src/wasm.rs`)    |

## Verify (ask before builds in agent sessions)

Some tests read generated corpora under `packages/fixtures/corpus/`
(`long-doc-500p`, `short-book-notes`). Those files are gitignored — generate
them first (or use the root wrappers that do it for you):

```bash
npm run gen:fixtures          # or: npm run test:core
cargo test -p hexabatz-core
cargo check -p hexabatz-core --features uniffi
cargo check -p hexabatz-core --target wasm32-unknown-unknown --features wasm
```

Optional WASM package for web:

```bash
bash scripts/build-wasm.sh   # requires wasm-bindgen-cli (or wasm-pack)
```

Writes `packages/core/pkg/` (gitignored) and copies `hexabatz_core.js` + `hexabatz_core_bg.wasm` to `apps/web/public/wasm/` for the Next client-only load (`/wasm/hexabatz_core.js`). Node runtimes read `packages/core/pkg/` straight from disk.

UniFFI (iOS / Android):

```bash
bash scripts/generate-uniffi-swift.sh    # host cdylib → bindings/swift/
bash scripts/generate-uniffi-kotlin.sh
bash scripts/build-ios-core.sh           # official (macOS + Xcode) → Vendor/…xcframework
# bash scripts/build-ios-core-linux.sh  # unsupported DIY — docs/platform/ios-core-linux-sdk.md
```

iOS **requires** the XCFramework (`Vendor/HexabatzCore.xcframework`); there is no Swift edit-window fallback.

## Relation to `packages/ts-shared`

This crate is the runtime source of truth for **migrated** document algos — there is no TypeScript fallback for those slices. Thin Codex wrappers call WASM for document order, unified views, search ids, and diff text; tags, Fabula mutation helpers, and color rules stay local in `ts-shared` / apps. `packages/ts-shared/src/wasm/core-api.ts` only declares the typed `WasmCoreApi` surface plus the registry every WASM caller reads from; loading the artifact is app-specific (`apps/web/lib/core-wasm` in the browser, `apps/api/src/core-wasm` in Nest).
