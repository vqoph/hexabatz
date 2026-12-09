# Codex — e2e backlog

Cross-client / browser scenarios for Document Codex.
Rust (`packages/core/src/codex/`) owns document order, unified views, search (ids), and diff text.
Tags, color rules, Fabula nextOrder/reorder/merge, and Nest validate/prune stay local (TS + Swift), covered by colocated Vitest / XCTest on each platform.

Contract: [`.cursor/rules/unit-testing.mdc`](../../../.cursor/rules/unit-testing.mdc). Index: [`README.md`](./README.md).

## 1. Fabula / document-order sort parity (web vs iOS)

- **What it guards:** The same Codex fixture yields the same ordered card id lists for document order and Fabula narration on web and iOS (missing `order` → `0`, then `createdAt` **string compare**, then `id`). Sjuzhet view order should match as well when covered. Both clients call the same core APIs (`document_order_ids` / `codex_views` → `{ all, fabula, sjuzhet }`).
- **Why not a unit test:** Needs real client hydration (web WASM wrappers + UI lists; iOS bridge + `CodexViews` cache) on the same payload — product parity across runtimes, not one module’s exports. Core already owns the comparator in Rust tests; local-rule cases stay in colocated platform specs.
- **Suggested Playwright / dual-client flow:** Seed a document whose `codex.json` has mixed `order` / omitted `order` / mixed ISO `createdAt` strings → open Codex Fabula (and all-cards / document order) on web → record id sequence → open the same document on iOS → assert identical sequences. Optional: Sjuzhet list on both clients.
