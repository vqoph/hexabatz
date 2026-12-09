export type EditorMode = 'visual' | 'source';

/**
 * Stable editor surface API for page/provider adapters.
 */
export type DocumentEditorApi = {
  getMarkdown: () => string;
  setMarkdown: (md: string) => void;
  insertText: (text: string) => void;
  insertChapter: (title: string) => void;
  /**
   * Inserts an inline `[N](note:id)` link at the cursor.
   * Returns false when the insert was skipped (read-only, notes disabled, etc.).
   */
  insertNoteLink: (noteId: string, displayNumber: number) => boolean;
  focus: () => void;
  /** True while the visual TipTap surface or source editor is focused. */
  isFocused: () => boolean;
  mode: EditorMode;
  setMode: (m: EditorMode) => void;
  scrollToLine: (line: number) => void;
};
