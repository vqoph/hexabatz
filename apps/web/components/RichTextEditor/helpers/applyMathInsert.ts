import type { Editor } from '@tiptap/react';
import type { MathInsertMode } from '../chrome/MathInsertModal';

/** Insert or update a math node from the toolbar modal confirm path. */
export function applyMathInsert(editor: Editor, latex: string, nextMode: MathInsertMode): void {
  const editingInline = editor.isActive('mathInline');
  const editingBlock = editor.isActive('mathBlock');

  if (nextMode === 'inline') {
    if (editingInline) {
      editor.chain().focus().updateMathInline(latex).run();
    } else if (editingBlock) {
      editor.chain().focus().deleteSelection().insertMathInline(latex).run();
    } else {
      editor.chain().focus().insertMathInline(latex).run();
    }
    return;
  }

  if (editingBlock) {
    editor.chain().focus().updateMathBlock(latex).run();
  } else if (editingInline) {
    editor.chain().focus().deleteSelection().insertMathBlock(latex).run();
  } else {
    editor.chain().focus().insertMathBlock(latex).run();
  }
}
