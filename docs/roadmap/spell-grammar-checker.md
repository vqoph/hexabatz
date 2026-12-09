# Plan: Spell & grammar checker

Status: **planned**  
Surface: web editor first (TipTap visual); iOS and source mode later  
Languages (v1): French + English  
Level (v1): spelling + grammar (stock LanguageTool rules; no literary / style packs beyond LT defaults)

## Goal

Underline spelling and grammar issues while writing, offer accept / ignore
actions, and never persist proofreading marks in the stored markdown.

## Decisions (locked)

| Topic        | Choice                                                                                                                                                                                                                                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine       | **LanguageTool** self-hosted (Docker; added to compose when implementation starts). OSS is rule-based only — LT Premium AI is cloud-only and not branchable.                                                                                                                                                          |
| Gateway      | NestJS proxy (`POST` under documents, JWT). Clients never call LT directly. Response is an **internal DTO** (`matches[]`), not raw LT JSON — so a later `llm` engine can plug in without UI churn.                                                                                                                    |
| Text scope   | **Mounted** edit-window text only when the sliding window is active — not the full body. See [edit-window](../editor/edit-window.md). That harness is the long-doc guard; a Web Worker is **not** planned for v1 (bottleneck is network/JVM, not client CPU).                                                         |
| UI marks     | TipTap / ProseMirror **decorations** (same family as `documentFindDecorations` under `apps/web/components/RichTextEditor/find/`). No persistent marks in the document.                                                                                                                                                |
| Timing       | **Async, non-blocking.** Debounce ~800–1200 ms after typing; `AbortController` + monotonic seq to drop stale responses; skip checks during a recent window shift. Decorations apply after the fact — never block caret / autosave.                                                                                    |
| Language     | Document / typography locale when available; otherwise LanguageTool `auto` constrained to `fr` / `en`.                                                                                                                                                                                                                |
| Fallback     | If LT is unreachable (or `LANGUAGETOOL_URL` empty): Nest short timeout + circuit breaker → `503 { available: false }`. Client clears LT underlines, enables browser `spellcheck` (spelling only), shows “Correcteur indisponible”, probes with backoff. No second engine (Harper / Grammalecte) in v1.                |
| Load control | Per-user rate-limit on the proofread endpoint (~1 req/s). Global Nest→LT semaphore default **3** concurrent checks (`PROOFREAD_LT_CONCURRENCY`); excess → fail-fast `429` (no queue that grows Nest/JVM RAM). Align LT threads; short timeouts. Under load the checker pauses; the rest of the app must stay healthy. |

### Ignored regions (v1)

Extract plain text for LT **excluding**:

- Math (inline / block)
- Chapter HTML markers
- Note links and citations (chrome nodes; do not treat their markup as prose)

Map LT character offsets back to ProseMirror positions via the same extraction map.

### UX (v1)

- Wavy underline under the match
- Popover: primary suggestion, apply, ignore for session
- Toggle in editor chrome to enable / disable proofreading
- Degraded banner / state when LT unavailable (browser spellcheck only)

## Out of scope (v1)

- Offline / WASM LanguageTool
- Second client engine (Harper, Grammalecte) as fallback
- Web Worker for extraction / mapping
- iOS proofreading UI
- Source-mode proofreading UI
- Persisted personal or project dictionaries
- Advanced literary / style rules beyond stock LT
- LLM / generative rewrite (possible later via Nest DTO; not LT Premium cloud)

## Phases

### 1 — Spike

- LanguageTool Docker image reachable from Nest
- Stub Nest endpoint that forwards a paragraph and returns the **internal** `matches[]` DTO
- Round-trip offset mapping on a single paragraph (plain text ↔ ProseMirror)
- Confirm timeout / empty-URL → `503 { available: false }` path

### 2 — Editor surface

- TipTap decoration extension + CSS underline
- Debounced client → Nest proofread call (abort + seq)
- Apply suggestion (replace range) and session ignore set
- Fallback UX: clear LT marks, browser `spellcheck`, unavailable indicator

### 3 — Document integration

- Mounted-window payload + remount / shift invalidation
- Ignore math / markers / note-citation nodes
- FR + EN language selection wired to document locale

### 4 — Hardening & load

- Per-user rate-limit + Nest→LT semaphore (`PROOFREAD_LT_CONCURRENCY`, default 3)
- Client backoff on `429` / `503` (same path as fallback)
- Chrome toggle, empty / error states

### 5 — Polish & tests

- Unit tests for decoration mapping and ignore-region extraction
- E2E smoke: open doc → type a known misspelling → underline appears → apply fix
- E2E or integration: LT down → degraded mode (no LT marks, browser spellcheck on)

## Success criteria

- Misspellings and common grammar issues in FR and EN are visible within ~1–1.5 s of pause while typing in the mounted window
- Accepting a suggestion updates the editor content only; saved markdown has no proofreading metadata
- Proofreading can be turned off without remounting the editor
- Long documents using the edit window do not send the full body to LanguageTool
- When LT is down or unset, the editor stays usable with browser spelling only and a clear unavailable state
- Under concurrent editors, excess proofread load fails fast (`429`/`503`) without taking down Nest or Postgres

## References

- [Edit window](../editor/edit-window.md)
- [Editor markdown subset](../editor/markdown-subset.md)
- Find decorations pattern: `apps/web/components/RichTextEditor/find/`
- Prior discussion (choices + load/fallback): [Spell checker analysis](405f52c5-f2fc-4c64-99e7-fcdd638a8c89)
