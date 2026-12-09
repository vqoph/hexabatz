import type { SourceEditorHandle } from './sourceEditorHandle';

/**
 * Insert `text` after the current selection of a Source editor and move the
 * caret after the inserted text. Goes through a normal CM6 transaction so the
 * editor `onChange` fires and edit-window splicing keeps the full document.
 */
export function insertAtSourceCaret(handle: SourceEditorHandle, text: string): void {
  const at = handle.view.state.selection.main.to;
  handle.view.dispatch({
    changes: { from: at, insert: text },
    selection: { anchor: at + text.length },
    scrollIntoView: true,
  });
}
