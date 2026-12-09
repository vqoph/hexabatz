# Edit window

Long documents stay one markdown string on disk and over the wire. The **edit window** only limits what the editor mounts in memory: a sliding slice of three segments (`prev | current | next`) so TipTap / `UITextView` never hold the full body while typing.

Source of truth: `packages/core` (`edit_window/`). Web (WASM) and iOS (UniFFI) call the same API; they do not reimplement partitioning or splice logic.

## Principle

1. **Full body is canonical** — store, autosave, and PUT always use the complete markdown.
2. **Activation** — window mode only when UTF-16 length **> 80 000**. Below that, the editor mounts the whole document.
3. **Segments** — prefer cuts on `<!-- section: chapter … -->` markers; otherwise one segment for the whole doc, then oversized pieces are split ~60 000 UTF-16 at `\n\n` (soft mounted cap ~180 000).
4. **Mount** — at most three consecutive segments around a center index. The editor edits `mountedMarkdown` only.
5. **Splice** — on change, replace the mounted absolute range inside the full string, then rebuild segments / remount.
6. **Shift** — edge scroll or outline/find jumps move the center (`shift` / `focusAbsoluteOffset` / `focusGlobalLine`). No shift while focused and a keystroke landed in the last ~400 ms.

Offsets are UTF-16 so web and Swift agree on ranges.

## Core API

| Piece                    | Role                                         |
| ------------------------ | -------------------------------------------- |
| `should_use_edit_window` | Gate on length                               |
| `DocumentSegmentIndex`   | Ordered absolute ranges                      |
| `DocumentEditWindow`     | Mount, splice, shift, local↔absolute mapping |
| `can_shift_edit_window`  | Quiet-period rule for remounts               |

Constants live in `packages/core/src/edit_window/policy.rs` (mirrored on iOS via UniFFI / bridge).

## Usage in apps

**Web** — `useDocumentEditWindow` + TipTap: when windowed, `setContent` / typing use the mounted slice; flush assembles the full body before Redux / PUT. Edge scroll and outline navigation call into the WASM handle. Guard: refuse a store flush if the assembled body shrank sharply (truncated slice bug).

**iOS** — `DocumentEditWindow` wraps `FfiDocumentEditWindow`; `DocumentEditorController` binds the mounted string into `UITextView`, splices on edit, shifts on edge loader / outline. Same thresholds via `HexabatzCoreBridge`.

**Find / outline / PageFlow** — operate on global coordinates against the full body (or assembled body on blur); convert to local offsets only when scrolling inside the mounted slice.
