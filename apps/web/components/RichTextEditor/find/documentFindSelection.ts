import type { Editor } from '@tiptap/react';
import type { RefObject } from 'react';
import type { SourceEditorHandle } from '../hooks/source/sourceEditorHandle';

/**
 * Visible selection text for seeding find-on-open.
 * Visual: TipTap selection. Source: source editor selection.
 * Empty / collapsed selection → null (leave existing query unchanged).
 */
export function getDocumentFindSelectionText(options: {
  mode: 'visual' | 'source';
  editor: Editor | null;
  sourceEditorRef: RefObject<SourceEditorHandle | null>;
}): string | null {
  const { mode, editor, sourceEditorRef } = options;

  if (mode === 'source') {
    const handle = sourceEditorRef.current;
    if (!handle) return null;
    const { selectionStart, selectionEnd, value } = handle;
    if (selectionStart === selectionEnd) return null;
    const selected = value.slice(selectionStart, selectionEnd);
    return selected.length > 0 ? selected : null;
  }

  if (!editor) return null;
  const { from, to, empty } = editor.state.selection;
  if (empty || from === to) return null;
  const selected = editor.state.doc.textBetween(from, to, '\n');
  return selected.length > 0 ? selected : null;
}
