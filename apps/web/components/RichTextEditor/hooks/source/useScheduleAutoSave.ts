import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLatestRef } from '@/hooks/useLatestRef';
import type { DocumentEditorApi } from '@/lib/document-editor/document-editor-api';

export const AUTOSAVE_DEBOUNCE_MS = 1000;

type UseScheduleAutoSaveParams = {
  content: string;
  isReadOnly: boolean;
  markDirty: () => void;
  onAutoSave: (markdown: string) => void;
  resolvedEditorApiRef: RefObject<DocumentEditorApi | null>;
};

/** Debounced autosave — call before TipTap so `onEditorActivity` can use it. */
export function useScheduleAutoSave({
  content,
  isReadOnly,
  markDirty,
  onAutoSave,
  resolvedEditorApiRef,
}: UseScheduleAutoSaveParams) {
  const contentRef = useLatestRef(content);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleAutoSave = useCallback(() => {
    if (isReadOnly) return;

    markDirty();

    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      const api = resolvedEditorApiRef.current;
      const toSave = api?.getMarkdown() ?? contentRef.current;
      onAutoSave(toSave);
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [contentRef, isReadOnly, markDirty, onAutoSave, resolvedEditorApiRef]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, []);

  return { scheduleAutoSave };
}
