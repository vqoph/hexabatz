import type { KeyboardEvent } from 'react';

type CreateSaveShortcutHandlerParams = {
  isReadOnly: boolean;
  onSave: (() => void) | undefined;
};

/** `onKeyDown` handler binding Ctrl/Cmd+S to the document save. */
export function createSaveShortcutHandler({ isReadOnly, onSave }: CreateSaveShortcutHandlerParams) {
  return (e: KeyboardEvent) => {
    if (isReadOnly) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      onSave?.();
    }
  };
}
