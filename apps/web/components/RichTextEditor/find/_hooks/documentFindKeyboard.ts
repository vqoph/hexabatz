import { useEffect } from 'react';
import { documentFindShortcutAction } from '../documentFindShortcuts';

type UseDocumentFindKeyboardParams = {
  openFind: (replace: boolean) => void;
  isReadOnly: boolean;
};

/**
 * Capture-phase document listener so Cmd/Ctrl+F works even when focus is on
 * the toolbar, sidebar, or elsewhere — React bubbling on the wrapper misses those.
 */
export function useDocumentFindKeyboard({ openFind, isReadOnly }: UseDocumentFindKeyboardParams) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = documentFindShortcutAction(event, {
        allowReplace: !isReadOnly,
      });
      if (!action) return;
      event.preventDefault();
      openFind(action === 'replace');
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [openFind, isReadOnly]);
}
