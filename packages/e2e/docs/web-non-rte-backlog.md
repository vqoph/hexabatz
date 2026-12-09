# Web (non-RTE) — unit-test debt / e2e backlog

Documentation of debt from the 2026-11-17 non-RTE audit. **Code cleanup is out of scope here** — when specs are thinned, fence transversal cases with Playwright (or drop if product coverage already exists).

Contract: [`.cursor/rules/unit-testing.mdc`](../../../.cursor/rules/unit-testing.mdc). RTE scenarios: [`rich-text-editor-backlog.md`](./rich-text-editor-backlog.md).

## 1. Facing-page mirrors — source/CSS greps

- **Spec:** `apps/web/lib/document-layout/facing-page-mirrors.spec.ts` — unit greps removed; pure layout math only.
- **Suggested Playwright:** facing-spread virtualization, note-link pointer-events, and click delegation on page mirrors in Visual/pages mode.

## 2. Note-body editor round-trip / dump folders

- Colocated: `noteBodyEditorExtensions.spec.ts`, `HorizontalSplitPane.spec.ts` (empty `__tests__/` removed).
- New specs must not land under `__tests__/`.
- **Suggested Playwright (if product still needs browser coverage):** create/edit a note body with marks → save/reload → Source/Visual parity for note markdown.

## 3. Outline / scroll latency (non-grep remainder)

- Overlaps RTE backlog §20 (`scroll-to-outline-line` settle timings). Do not reintroduce source-grep of settle constants in web units.
- **Suggested Playwright:** in-place outline jump settles quickly; remounted-slice jump waits for page-flow settle (see RTE backlog).

## 4. Loader placement

- Covered primarily in [`rich-text-editor-backlog.md`](./rich-text-editor-backlog.md) §17. Non-RTE units should not reassemble `DocumentSourcePane` / page-canvas hosts to assert loader DOM parents.

## 5. Naming / colocation (not e2e, but contract debt)

Phase 2 done: fold helpers live in `chapter-endnotes-fold.spec.ts`; `selection-to-postits.spec.ts` uses a minimal TipTap stack (no `createNoteBodyEditorExtensions`).

## Out of scope in this doc

WASM subject-of-test ownership and moving `load-core-wasm-node` out of `apps/web` — see the unit-testing rule (package-local helper later). Do not add new package imports of the web loader.
