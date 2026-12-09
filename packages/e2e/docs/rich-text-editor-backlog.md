# Rich Text Editor — e2e implementation backlog

Phase 3 Vitest deletions for transversal RTE specs are **done**. This file is an **e2e implementation backlog**: cross-module / layout / source-grep / live-doc behaviors that must not return as Vitest dumps. Prefer Playwright (or an existing e2e) for coverage still needed in product.

Unit-test destinations (colocated specs, `ts-shared`, etc.) are out of scope here. Contract: [`.cursor/rules/unit-testing.mdc`](../../../.cursor/rules/unit-testing.mdc). Index: [`README.md`](./README.md).

## Baseline (pre-reorg)

| Field              | Value                          |
| ------------------ | ------------------------------ |
| Date               | 2026-11-17                     |
| Command            | `npm run test --workspace=web` |
| Test files         | **95** passed (95)             |
| Tests              | **560** passed (560)           |
| Runner             | Vitest v4.1.10                 |
| Duration (approx.) | ~20s                           |

## Post-reorg (Phase 5)

| Field      | Value                                                          |
| ---------- | -------------------------------------------------------------- |
| Date       | 2026-11-17                                                     |
| Command    | `npm run test --workspace=web`                                 |
| Test files | **83** passed (83)                                             |
| Tests      | **491** passed (491)                                           |
| Runner     | Vitest                                                         |
| Notes      | Transversal Vitest removed; colocated units + ts-shared remain |

---

## Scenarios

### 1. Source-mode edit window wiring (CodeMirror + real WASM window)

- **Original spec:** `edit-window-source-wiring.spec.ts` (+ helper `source-window-harness.ts`)
- **What it guards:** Source pane mounts a WASM edit-window slice (not the full body); CodeMirror edits splice into the window and publish the full markdown; `insertText` / `createNote` go through caret transactions; focusing a far line or outline jump shifts the slice, scrolls the source caret, and dismisses the navigate loader; a newer outline jump supersedes an in-flight one.
- **Why not a unit test:** Assembles `useDocumentEditWindow` (real WASM), real `SourceEditor` (CodeMirror), `useDocumentEditorApi`, and a harness store — emergent product wiring, not one module’s exports.
- **Suggested Playwright flow:** Seed a long document → open Source mode → assert editor text length ≪ full body → type a marker and reload/save → jump outline to a distant chapter → expect navigate loader flash, caret on target heading, then idle. Repeat with a second jump mid-flight and assert only the last target wins.

### 2. Editor API mode flush and outline navigate (visual + fake TipTap)

- **Original spec:** `edit-window-source-wiring.spec.ts` (`describe('editor API (visual editor, fake TipTap)')`)
- **What it guards:** `setMode('source')` flushes the TipTap slice into the window without assembling the full document (and publishes directly when not windowed); outline jump in window mode shows loader → focuses window → one scroll with slice-local line → dismiss; non-windowed docs never show the navigate loader; a newer jump aborts the previous (no scroll / no dismiss for the aborted one).
- **Why not a unit test:** Crosses document editor API, edit window, TipTap flush, and loader callbacks in one flow.
- **Suggested Playwright flow:** Open a long doc in Visual → switch to Source and back without truncating body → outline-jump with loader visible → on a short (non-windowed) doc, outline-jump with no navigate loader.

### 3. Edge-scroll gating and TipTap remount timing

- **Original spec:** `edit-window-source-wiring.spec.ts` (`describe('edit window hook: edge scroll gating and TipTap remount timing')`)
- **What it guards:** Edge listeners attach for Source only when `edgeScrollEnabled` is set; Source→Visual remount is deferred so `setContent` is not mid-render; focusing a far line in Visual remounts synchronously exactly once.
- **Why not a unit test:** Timing and listener attachment depend on the composition of edit-window hook + TipTap remount + mode flags.
- **Suggested Playwright flow:** Long doc, Source mode: scroll near slice edges and confirm content shifts without TipTap remount; switch to Visual mid-edit and assert no React flushSync / blank flash; Visual outline jump remounts once and lands on the chapter.

### 4. Source mode bridge (edits → window + autosave + scroll flush)

- **Original spec:** `edit-window-source-wiring.spec.ts` (`describe('useSourceModeBridge')`)
- **What it guards:** Source edits forward to the window and schedule one autosave; read-only ignores edits; entering Source flushes a pending source scroll.
- **Why not a unit test:** Bridge sits between CodeMirror, edit window, and autosave scheduling — collaboration of hooks.
- **Suggested Playwright flow:** Source edit on a long doc → assert autosave / dirty → reopen as read-only and confirm keystrokes do not change body → switch Visual→Source with a pending scroll target and confirm caret lands.

### 5. Note renumber sync after createNote in a windowed visual editor

- **Original spec:** `edit-window-note-renumber-sync.spec.ts`
- **What it guards:** Inserting a note link on a long multi-chapter doc with many existing links renumbers labels (e.g. fresh link becomes `[10]`); when the renumbered full body lands, caret and window center stay correct whether TipTap still has focus or focus already moved away — and `setContent` is not forced.
- **Why not a unit test:** Needs real TipTap editor + edit window + renumber publish + focus-order races across modules.
- **Suggested Playwright flow:** Long doc with many note links → Visual createNote via shortcut and via toolbar click → assert new label, caret after the link, no jump to another chapter, body still full length after save/reload.

### 6. Edit-window scroll persist safety (integration cases 1–3)

- **Original spec:** `edit-window-scroll-save.spec.ts` (cases: raw WASM vs TipTap serialize noise; TipTap baseline after remount ignores assemble; TipTap serialize must not shrink full via splice)
- **What it guards:** After a scroll-driven remount, TipTap’s serialize of the mounted slice differs from raw WASM markdown (noise); the remount baseline must not trigger a save rewrite from assemble; splicing TipTap’s remounted serialize must not shrink the full document.
- **Why not a unit test:** Cases 1–3 need TipTap + WASM window + fixture `long-doc-500p` assembled together. (Cases 4–6 are pure `editWindowPersistPolicy` and move to that unit spec.)
- **Suggested Playwright flow:** Seed `long-doc-500p` → scroll / outline-jump enough to remount the window → blur/idle save → reload and assert body length and chapter count unchanged (no truncated save).

### 7. Document find hook in source mode (debounced scan + openFind)

- **Original spec:** `document-find-hook.spec.ts`
- **What it guards:** Debounced find populates results; typing does not flip to searching or clear previous results mid-keystroke; superseded scans cancel; short queries clear; late `setQuery` after close is ignored; `openFind` seeds from source selection and keeps an open replace panel.
- **Why not a unit test:** Mounts find hook against a live source/edit-window environment rather than isolating `documentFindCore` / decorations.
- **Suggested Playwright flow:** Source mode → open Find → type multi-char query with pauses → assert progressive results and no flicker → open Find with a selection as seed → open Replace then Find again without closing Replace.

### 8. Find navigation across an edit-windowed source editor

- **Original spec:** `document-find-navigate.spec.ts`
- **What it guards:** Next-match to a hit outside the mounted slice shows navigate loader, shifts the window, selects the match, then dismisses the loader; in-slice matches do not show the loader.
- **Why not a unit test:** Orchestrates find, edit window shift, CodeMirror selection, and loader callbacks.
- **Suggested Playwright flow:** Long doc Source → Find a rare term that appears far from the initial slice → Next → expect loader then selection on match; Next to an in-slice hit with no loader.

### 9. Source find painting (slice-local decorations)

- **Original spec:** `document-find-source-paint.spec.ts`
- **What it guards:** Matches paint at slice-local offsets (with and without edit window); absolute matches map via mounted base; matches beyond the slice end never paint outside; multi-segment active match marks every segment; no paint while the first scan has no matches yet.
- **Why not a unit test:** Production call shape through `useSyncEffects` + CodeMirror decorations + mounted base — cross-hook integration. (Pure mapping helpers stay as unit tests.)
- **Suggested Playwright flow:** Source Find on a windowed doc → assert highlight marks only inside visible pane → navigate so the active match spans segments → confirm all segments highlighted; empty query / no matches → no leftover marks.

### 10. Harbor Ledger page-flow regression

- **Original spec:** `page-flow-harbor-ledger.spec.ts`
- **What it guards:** WASM destination geometry stays aligned with canvas CSS vars; every chapter starts on its own page after front matter; no stacked chapter-marker spacers after chapter endnotes; no phantom full-page spacers at chapter boundaries; short-book-notes + chapter endnotes paginate without stacked spacers.
- **Why not a unit test:** Full TipTap stack + fixture markdown + WASM measure + DOM endnote placements — fixture regression across page-flow and chapter endnotes.
- **Suggested Playwright flow:** Open Harbor Ledger (or seeded equivalent) in Visual/pages → screenshot or assert page breaks at chapter titles → scroll chapter endnotes → assert no double blank pages / stacked spacers between chapters.

### 11. Chapter boundary breaks (short-book-notes)

- **Original spec:** `page-flow-chapter-boundary-debug.spec.ts`
- **What it guards:** On `short-book-notes`, chapter handoff breaks at the marker (not inside body text); DOM endnotes handoff before ch2 is not a phantom spacer.
- **Why not a unit test:** Named-fixture debug regression needing assembled pagination + endnotes, not a single extension unit.
- **Suggested Playwright flow:** Seed `short-book-notes` → Visual pages → verify chapter 2 starts on a clean page break at the heading; endnotes before ch2 do not leave an empty full page.

### 12. Endnotes page-flow chrome before notify

- **Original spec:** `endnotes-page-flow-chrome-order.spec.ts`
- **What it guards:** Before-notify handlers run before page-flow listeners would clone (non-windowed pages); handlers unregister cleanly; `applyEndNoteChrome` inserts trailing+transition spacers that mirrors clone.
- **Why not a unit test:** Ordering contract between endnotes chrome and page-flow notify/clone across extensions.
- **Suggested Playwright flow:** Non-windowed doc with chapter endnotes → toggle notes / recompute pages → assert spacer chrome appears once (no duplicate clone) and survives remount without double spacers.

### 12b. Chapter-end caret with endnotes (pages + scroll)

- **What it guards:** Endnotes widgets sit as top-level siblings (not inside the last `<p>`); caret after the last word, arrow-down / click below the last line, fold toggle, and sheet spacers stay correct in both view modes without scroll jump while typing.
- **Why not a unit test:** Needs real browser caret/IME geometry plus page-flow chrome across modes; placement parent/caret-in-textblock is covered by a colocated ChapterEndNotes unit.
- **Suggested Playwright flow:** Seed a multi-chapter doc with linked notes → Visual pages and scroll → place caret at chapter end, arrow/click around notes, toggle fold, type near the boundary → assert no caret stuck in notes chrome and no stacked blank sheets.

### 13. Architecture guards (CSS + composition wiring via source text)

- **Original spec:** `architecture-guards.spec.ts`
- **What it guards:** Navigate loader CSS covers canvas hosts (pages + source) with fixed overlay/spinner sizing and no ProseMirror opacity fade; composition root passes `edgeScrollEnabled` separately from `isVisualMode`; runtime hands edit-window navigate loader callbacks to find.
- **Why not a unit test:** Explicitly `readFileSync` on CSS/TS — no behavioral seam; plan forbids source-grep unit specs.
- **Suggested Playwright flow:** Visual and Source navigate (outline / find) → assert loader overlay covers the scrollport, editor text stays visible (not faded), spinner centered; Source edge-scroll shifts without TipTap remount; Find far-match shows the same navigate loader.

### 14. TipTap setContent flush safety (source-grep)

- **Original spec:** `use-document-tiptap-flush.spec.ts`
- **What it guards:** External markdown and documentType remount `setContent` are deferred via `queueMicrotask` so TipTap `flushSync` is not mid-effect; store rebind still runs when not editable even if focused.
- **Why not a unit test:** Asserts implementation text of `useTipTapStoreSync` / `useTipTapDocumentTypeRemount`, not observable behavior of one pure module.
- **Suggested Playwright flow:** External store update while editor focused (collab/remote or mode switch) and document-type change → no React “flushSync was called from inside a lifecycle” console error; read-only rebind still refreshes content.

### 15. Live-doc superscript repro style (accented text before `^`)

- **Original spec:** `sup-live-repro.spec.ts`
- **What it guards:** Accented French line with `XXI^ieme^` — pandoc/WASM start index matches JS `indexOf` (not UTF-8 byte offset); TipTap parses a superscript mark with no visible carets and round-trips `XXI^ieme^`.
- **Why not a unit test (this file):** Live-doc / incident-shaped repro. The accented parsing case itself folds into `extensions/Superscript.spec.ts` as an anonymous unit; keep e2e only if product paste/import of such lines still needs browser coverage.
- **Suggested Playwright flow:** Paste or import a line with accented text before `^ieme^` → Visual shows “XXIième”-style superscript without caret characters → Source round-trip keeps `XXI^ieme^`.

### 16. Document find source perf harness (long-doc-500p)

- **Original spec:** `document-find-source-perf.harness.spec.ts` (formerly harness-only; Vitest harness mode removed in Phase 3)
- **What it guards:** Full-document WASM find scan mapped onto a mid-document mounted slice; decoration sets stay consistent while matches accumulate progressively (behavioral counts only — no timing thresholds).
- **Why not a unit test:** Large-corpus harness spanning scan + decoration pipeline; absolute timing belongs in real browser e2e.
- **Existing / suggested Playwright:** Prefer extending [`packages/e2e/src/ui/long-doc-editor-perf.spec.ts`](../src/ui/long-doc-editor-perf.spec.ts) (already seeds `long-doc-500p`, measures edit-window shift / typing). Add a Source Find case: open Find for a common word, Next across slices, assert highlights and no runaway remounts (reuse `__hexabatzEditorPerf` if useful).

### 17. Loader placement / slice-binding (not pure `useEditWindowLoader`)

- **Original spec:** `edit-window-loader.spec.ts` (`describe('loader placement')` — not the hook unit block)
- **What it guards:** Source navigate loader on the canvas (outside editor pane); source edge loader inside the pane with direction; navigate loader remounts on epoch; mounted markdown binds into source editor and forwards edits; idle renders no source loader; page-canvas navigate loader on host outside shell; content stays mounted while loader shows; page-canvas edge loader inside shell; epoch remount on pages.
- **Why not a unit test:** Renders `DocumentSourcePane` / page canvas hosts with loader props — component placement + slice binding, not the loader hook alone. (`useEditWindowLoader` cases stay as a unit spec.)
- **Suggested Playwright flow:** Outline jump and edge-scroll in Source and Visual → assert loader DOM parent (canvas vs pane), spinner remount on rapid jumps, editor content still in DOM under overlay, Source edits still apply after dismiss.

### 18. Golden `pageCount` / edit-window assembled measure (ts-shared + e2e beyond unit)

- **Original spec:** `page-flow-shared-measure.spec.ts` (notably `matches shared golden pageCount for doc-test-count-char on pocket`; `keeps full-document pageCount when TipTap mounts an edit-window slice`; `keeps assembled pageCount for an epilogue edit window`)
- **What it guards:** Shared golden page count for a known fixture/preset; when TipTap only mounts a mid-doc or epilogue edit-window slice, assembled/full-document `pageCount` stays correct (not slice-local).
- **Status:** Golden `pageCount` belongs in Rust `packages/core` (not Vitest/`ts-shared`). Slice-vs-full assembled count while TipTap is mounted remains cross-module — keep a thin Playwright check that UI page chrome matches full-doc count on a windowed long doc.
- **Suggested Playwright flow:** Open `doc-test-count-char` (or long doc) on pocket preset → read UI page count → compare to known golden; scroll to epilogue / mid-doc so only a slice is mounted → page count must not drop to slice size.

### 19. WASM `focusGlobalLine` / outline navigation — **covered in Rust**

- **Original spec:** `edit-window-navigation.spec.ts`
- **What it guards:** Jumping to a chapter outside the mounted slice remounts via `focusGlobalLine`; re-focusing an already-centered line keeps the same mounted markdown.
- **Status:** Core behavior lives in `packages/core` Rust tests — do not re-assert in `ts-shared` Vitest. Product outline jump still needs Playwright if the UI path is not covered by `long-doc-editor-perf.spec.ts`.
- **Suggested Playwright flow:** Long doc outline → jump to last chapter (expect remount/shift) → jump again to same chapter (no extra remount / stable content). Overlaps with `long-doc-editor-perf.spec.ts` case C.

### 20. Outline in-place scroll latency (removed source-grep settle)

- **Original spec:** `scroll-to-outline-line.spec.ts` (latency / settle branch removed in Phase 2 Agent C)
- **What it guards:** In-place outline scroll used a short settle (`~50ms`) vs remounted-slice settle (`~450ms`) and remount-gated `requireEvent` — formerly asserted via source inspection.
- **Why not a unit test:** Timing thresholds and remount-gated settle are product UX; source-grep of settle constants is forbidden in unit specs.
- **Suggested Playwright flow:** Citation/outline jump that does **not** remount the edit window settles quickly; jump that remounts the slice waits for page-flow settle before scrolling.

### 21. `findPosForMarkdownLine` stack coupling (optional)

- **Original spec:** remaining cases in `reader/scrollToOutlineLine.spec.ts`
- **What it guards:** Mapping a markdown line to a TipTap position via outline/WASM resolution.
- **Why optional e2e:** Spec is colocated but still uses `createDocumentEditorExtensions()` + WASM (not a pure module boundary). Long-term: mock WASM + minimal TipTap schema in the unit, **or** cover outline jump position landing in Playwright and thin the unit.
- **Suggested Playwright flow:** Outline click → visual caret/viewport lands on the target heading (overlaps §19 / long-doc outline jump).

### 22. WASM `utf16Len` parity — **covered in Rust**

- **Original spec:** case in `document-find.spec.ts` (`core utf16Len matches JS string .length`)
- **Status:** Covered in `packages/core` (`utf16` / edit-window parity). No Vitest/`ts-shared` mirror; no e2e needed.

---

## Status (Vitest deletions done; Playwright TBD)

Deleted transversal Vitest specs + harness helper (see git history). Remaining under `components/RichTextEditor/__tests__/`:

- `long-document.ts` — still imported by colocated `editWindowWasmSync` / `editWindowSplice` specs; delete only when those stop using it

Removed: Vitest `VITEST_HARNESS` / `*.harness.spec.ts` special casing and `test:harness` script.

Relocated entries above (§18, §19, §22) keep unit coverage in `packages/ts-shared`; pending rows still need Playwright (or confirmation that an existing e2e covers them).

Do **not** reintroduce transversal Vitest coverage for the scenarios above — implement Playwright instead.
