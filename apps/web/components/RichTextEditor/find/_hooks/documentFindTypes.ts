import type { Editor } from '@tiptap/react';
import type { RefObject } from 'react';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import type { FocusGlobalLineResult } from '../../editWindow/types';
import type { SourceEditorHandle } from '../../hooks/source/sourceEditorHandle';

/**
 * Options for the useDocumentFind hook.
 *
 * Includes editor context, markdown state, UI mode (visual or source),
 * and callbacks for focus and scroll management.
 */
export type UseDocumentFindOptions = {
  /** Current document markdown content */
  markdown: string;

  /** Callback to update markdown content */
  setMarkdownAction: (next: string) => void;

  /** Current editing mode: 'visual' (TipTap editor) or 'source' (raw markdown) */
  mode: 'visual' | 'source';

  /** TipTap editor instance in visual mode (may be null if in source mode) */
  editor: Editor | null;

  /** Reference to the scroll container for visual mode */
  scrollRootRef: RefObject<HTMLElement | null>;

  /** Reference to the source editor handle (CM6 adapter) */
  sourceEditorRef: RefObject<SourceEditorHandle | null>;

  /** Reference to the WASM edit window for mounted content operations */
  editWindowRef: RefObject<WasmDocumentEditWindowHandle | null>;

  /** Callback to focus an absolute offset in the document (may shift edit window). */
  focusAbsoluteOffsetAction: (offset: number) => FocusGlobalLineResult;

  /** Show/hide edit-window navigate loader around find reveals that remount. */
  showNavigateLoader?: () => void;
  completeNavigateLoader?: () => void;

  /** Whether the document is read-only (disables replacements) */
  isReadOnly: boolean;
};
