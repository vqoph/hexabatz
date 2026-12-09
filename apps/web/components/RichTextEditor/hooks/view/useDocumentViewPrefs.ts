import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import type { DocumentDisplaySurface } from '@/lib/document-display/document-display-surface';
import {
  readDocumentViewMode,
  writeDocumentViewMode,
  type DocumentViewMode,
} from '@/lib/document-display/document-view-mode';
import {
  readDocumentPagesLayout,
  writeDocumentPagesLayout,
  type DocumentPagesLayout,
} from '@/lib/document-display/document-pages-layout';
import {
  readDocumentCanvasAlign,
  writeDocumentCanvasAlign,
  type DocumentCanvasAlign,
} from '@/lib/document-display/document-canvas-align';
import {
  readDocumentScrollWidth,
  writeDocumentScrollWidth,
  type DocumentScrollWidth,
} from '@/lib/document-display/document-scroll-width';
import {
  readerLayoutChoice,
  type ReaderLayoutChoice,
} from '../../reader/DocumentReaderLayoutToggle';
import {
  captureViewportAnchor,
  restoreViewportAnchor,
  type ViewportAnchor,
} from '../../reader/viewportAnchor';
import { waitForPageFlowSettle } from '../../editWindow/pageFlowSettle';
import type { EditHereTooltipState } from '../../chrome/EditHereTooltip';

type UseDocumentViewPrefsParams = {
  isMobileViewport: boolean;
  canUsePagesView: boolean;
  isReadOnly: boolean;
  /** Prefs storage namespace — public reader must stay isolated from the editor. */
  surface?: DocumentDisplaySurface;
};

/**
 * View / pages / canvas prefs. Call before TipTap (needs `visualEditable`).
 * Pass `editor` into `useDocumentViewAnchorRestore` after.
 */
export function useDocumentViewPrefs({
  isMobileViewport,
  canUsePagesView,
  isReadOnly,
  surface = 'editor',
}: UseDocumentViewPrefsParams) {
  const [viewMode, setViewMode] = useState<DocumentViewMode>(() => {
    const saved = readDocumentViewMode(surface);
    return canUsePagesView ? saved : 'scroll';
  });
  /** Mobile: force scroll full-bleed (iOS parity); desktop: honor pages when allowed. */
  const effectiveViewMode: DocumentViewMode = isMobileViewport
    ? 'scroll'
    : canUsePagesView
      ? viewMode
      : 'scroll';
  const [pagesLayout, setPagesLayout] = useState<DocumentPagesLayout>(() =>
    readDocumentPagesLayout(surface),
  );
  const effectivePagesLayout: DocumentPagesLayout = isMobileViewport ? 'single' : pagesLayout;
  const pagesPreviewOnly = effectiveViewMode === 'pages';
  const visualEditable = !isReadOnly && !pagesPreviewOnly;
  const [canvasAlign, setCanvasAlign] = useState<DocumentCanvasAlign>(() =>
    readDocumentCanvasAlign(surface),
  );
  const effectiveCanvasAlign: DocumentCanvasAlign = isMobileViewport ? 'left' : canvasAlign;
  const [scrollWidth, setScrollWidth] = useState<DocumentScrollWidth>(() =>
    readDocumentScrollWidth(surface),
  );
  /** Mobile: full-bleed scroll; desktop: honor comfort vs page-width column. */
  const effectiveScrollWidth: DocumentScrollWidth = isMobileViewport ? 'comfort' : scrollWidth;
  const [editHereTooltip, setEditHereTooltip] = useState<EditHereTooltipState | null>(null);
  const pendingEditCaretRef = useRef<number | null>(null);
  const viewAnchorRef = useRef<ViewportAnchor | null>(null);
  /** Filled by the orchestrator after TipTap mounts (for layout handlers). */
  const editorRef = useRef<Editor | null>(null);

  const captureCurrentViewAnchor = useCallback((): ViewportAnchor | null => {
    const editor = editorRef.current;
    const canvas = editor?.view.dom.closest('.document-page-canvas');
    if (!editor || !(canvas instanceof HTMLElement)) return null;
    return captureViewportAnchor(editor.view, canvas);
  }, []);

  const handleReaderLayoutChange = useCallback(
    (choice: ReaderLayoutChoice) => {
      if (!canUsePagesView && choice !== 'scroll') return;
      const current = readerLayoutChoice(effectiveViewMode, effectivePagesLayout);
      if (choice === current) return;

      viewAnchorRef.current = captureCurrentViewAnchor();
      setEditHereTooltip(null);

      if (choice === 'scroll') {
        setViewMode('scroll');
        writeDocumentViewMode('scroll', surface);
        return;
      }

      const nextLayout: DocumentPagesLayout = choice === 'pages-facing' ? 'facing' : 'single';
      setViewMode('pages');
      writeDocumentViewMode('pages', surface);
      if (nextLayout !== pagesLayout) {
        setPagesLayout(nextLayout);
        writeDocumentPagesLayout(nextLayout, surface);
      }
    },
    [
      canUsePagesView,
      captureCurrentViewAnchor,
      effectivePagesLayout,
      effectiveViewMode,
      pagesLayout,
      surface,
    ],
  );

  const switchToScrollAtAnchor = useCallback(
    (anchor: ViewportAnchor, focusCaret: boolean) => {
      viewAnchorRef.current = anchor;
      pendingEditCaretRef.current = focusCaret ? anchor.pos : null;
      setEditHereTooltip(null);
      setViewMode('scroll');
      writeDocumentViewMode('scroll', surface);
    },
    [surface],
  );

  const handleCanvasAlignChange = useCallback(
    (next: DocumentCanvasAlign) => {
      setCanvasAlign(next);
      writeDocumentCanvasAlign(next, surface);
    },
    [surface],
  );

  const handleScrollWidthChange = useCallback(
    (next: DocumentScrollWidth) => {
      setScrollWidth(next);
      writeDocumentScrollWidth(next, surface);
    },
    [surface],
  );

  return {
    effectiveViewMode,
    effectivePagesLayout,
    pagesPreviewOnly,
    visualEditable,
    canvasAlign,
    effectiveCanvasAlign,
    scrollWidth,
    effectiveScrollWidth,
    editHereTooltip,
    setEditHereTooltip,
    handleReaderLayoutChange,
    switchToScrollAtAnchor,
    handleCanvasAlignChange,
    handleScrollWidthChange,
    editorRef,
    viewAnchorRef,
    pendingEditCaretRef,
  };
}

type UseDocumentViewAnchorRestoreParams = {
  editor: Editor | null;
  /** Keeps view-prefs layout handlers pointed at the live TipTap instance. */
  editorRef: ReturnType<typeof useDocumentViewPrefs>['editorRef'];
  effectiveViewMode: DocumentViewMode;
  effectivePagesLayout: DocumentPagesLayout;
  isReadOnly: boolean;
  viewAnchorRef: ReturnType<typeof useDocumentViewPrefs>['viewAnchorRef'];
  pendingEditCaretRef: ReturnType<typeof useDocumentViewPrefs>['pendingEditCaretRef'];
};

/**
 * After pages ↔ scroll reflow, restore the same document position in the
 * scrollport (and optional caret). Call after TipTap provides `editor`.
 * Also syncs `editorRef` so layout handlers see the mounted instance.
 */
export function useDocumentViewAnchorRestore({
  editor,
  editorRef,
  effectiveViewMode,
  effectivePagesLayout,
  isReadOnly,
  viewAnchorRef,
  pendingEditCaretRef,
}: UseDocumentViewAnchorRestoreParams) {
  useEffect(() => {
    editorRef.current = editor;
  }, [editor, editorRef]);

  useLayoutEffect(() => {
    const anchor = viewAnchorRef.current;
    if (!anchor || !editor) return;

    const canvas = editor.view.dom.closest('.document-page-canvas');
    if (!(canvas instanceof HTMLElement)) return;

    const restore = () => {
      restoreViewportAnchor(editor.view, canvas, anchor);
      const caretPos = pendingEditCaretRef.current;
      if (caretPos !== null && effectiveViewMode === 'scroll' && !isReadOnly) {
        const size = editor.state.doc.content.size;
        const clamped = Math.max(0, Math.min(caretPos, size));
        editor.chain().focus().setTextSelection(clamped).run();
      }
    };
    restore();
    const dispose = waitForPageFlowSettle({
      container: canvas,
      onSettled: restore,
      onFrame: restore,
      onPageFlow: restore,
      repeatUntilTimeout: true,
      maxMs: 500,
    });
    return () => {
      dispose();
      if (viewAnchorRef.current === anchor) viewAnchorRef.current = null;
      if (pendingEditCaretRef.current !== null && effectiveViewMode === 'scroll') {
        pendingEditCaretRef.current = null;
      }
    };
  }, [
    effectiveViewMode,
    effectivePagesLayout,
    editor,
    isReadOnly,
    viewAnchorRef,
    pendingEditCaretRef,
  ]);
}
