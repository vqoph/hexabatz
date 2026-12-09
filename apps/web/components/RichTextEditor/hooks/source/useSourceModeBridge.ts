import { useCallback, useEffect } from 'react';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';

type UseSourceModeBridgeParams = {
  mode: EditorMode;
  isReadOnly: boolean;
  scheduleAutoSave: () => void;
  handleEditorMarkdownChange: (markdown: string) => void;
  flushPendingSourceScroll: () => void;
};

/**
 * Source-mode bridge: drive autosave from SourceEditor edits, forward markdown
 * into the document core, and flush a pending outline scroll after the source
 * pane mounts (child `SourceEditor` fills `sourceEditorRef` before this effect).
 */
export function useSourceModeBridge({
  mode,
  isReadOnly,
  scheduleAutoSave,
  handleEditorMarkdownChange,
  flushPendingSourceScroll,
}: UseSourceModeBridgeParams) {
  useEffect(() => {
    if (mode !== 'source') return;
    flushPendingSourceScroll();
  }, [mode, flushPendingSourceScroll]);

  const handleSourceChange = useCallback(
    (value: string) => {
      if (isReadOnly) return;
      handleEditorMarkdownChange(value);
      scheduleAutoSave();
    },
    [handleEditorMarkdownChange, isReadOnly, scheduleAutoSave],
  );

  return { handleSourceChange };
}
