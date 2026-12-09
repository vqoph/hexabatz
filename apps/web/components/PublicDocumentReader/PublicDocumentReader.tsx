import { useCallback, useMemo, useRef, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import clsx from 'clsx';
import { pageLayoutFromApi } from '@/lib/document-editor/page-layout-from-api';
import { DocumentPageCanvas } from '@/components/RichTextEditor/reader/DocumentPageCanvas';
import { scrollVisualEditorToMarkdownLine } from '@/components/RichTextEditor/reader/scrollToOutlineLine';
import { useDocumentTipTap } from '@/components/RichTextEditor/hooks/useDocumentTipTap';
import {
  useDocumentViewAnchorRestore,
  useDocumentViewPrefs,
} from '@/components/RichTextEditor/hooks/view/useDocumentViewPrefs';
import { useEditorExtensionSync } from '@/components/RichTextEditor/hooks/tiptap/useEditorExtensionSync';
import { BrandMark } from '@/components/BrandLogo';
import { useDocumentOutline } from '@/components/DocumentOutline';
import { useTranslations } from '@/i18n/hooks';
import { flashScrollToChapterEndnote } from '@/lib/notes';
import { readNoteCitationStyle } from '@/lib/document-display/note-citation-style';
import { resolveDocumentTypography } from '@/lib/document-metadata/document-typography';
import '@/lib/document-metadata/document-typography-fonts';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';
import { useMobileViewport } from '@/hooks/useMobileViewport';
import type { DocumentNoteDto, DocumentPageLayoutDto } from '@/store/api/generated';
import {
  canDocumentHaveChapters,
  canDocumentHaveNotes,
  canDocumentHavePagesView,
  findResolvedNote,
  requireHexabatzCoreWasm,
  type ResolvedNotesResult,
} from 'ts-shared';
import { PublicDocumentOutlineDrawer, PublicDocumentOutlineRail } from './PublicDocumentOutline';
import { PublicDocumentReaderHeader } from './PublicDocumentReaderHeader';
import { notesFromDto, resolvePublicDocumentType } from './publicDocumentHelpers';
import '@/components/RichTextEditor/styles/index.css';

const EMPTY_RESOLVED: ResolvedNotesResult = { groups: [], notes: [] };
const DISPLAY_SURFACE = 'public' as const;

export type PublicDocumentReaderProps = {
  title: string;
  author?: string;
  body: string;
  typography: string;
  language: string;
  documentType: string;
  pageLayout: DocumentPageLayoutDto;
  pageCount: number;
  notes?: DocumentNoteDto[];
};

/** Gates TipTap on WASM — `useDocumentTipTap` requires a loaded core module. */
export function PublicDocumentReader(props: PublicDocumentReaderProps) {
  const t = useTranslations();
  const coreReady = useHexabatzCoreReady();

  if (!coreReady) {
    return (
      <p className="px-6 py-8 text-sm text-text-muted" data-testid="public-document-reader-loading">
        {t('common.loading')}
      </p>
    );
  }

  return <PublicDocumentReaderReady {...props} />;
}

function PublicDocumentReaderReady({
  title,
  author,
  body,
  typography,
  language,
  documentType: documentTypeRaw,
  pageLayout: pageLayoutRaw,
  pageCount,
  notes: notesDto,
}: PublicDocumentReaderProps) {
  const t = useTranslations();
  const isMobileReader = useMobileViewport();
  const documentType = resolvePublicDocumentType(documentTypeRaw);
  const canUsePagesView = canDocumentHavePagesView(documentType);
  const canUseNotes = canDocumentHaveNotes(documentType);
  const showOutline = canDocumentHaveChapters(documentType);

  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState(false);

  const canvasScrollRef = useRef<HTMLDivElement | null>(null);

  const {
    effectiveViewMode,
    effectivePagesLayout,
    effectiveCanvasAlign,
    effectiveScrollWidth,
    handleReaderLayoutChange,
    handleCanvasAlignChange,
    handleScrollWidthChange,
    editorRef,
    viewAnchorRef,
    pendingEditCaretRef,
  } = useDocumentViewPrefs({
    isMobileViewport: isMobileReader,
    canUsePagesView,
    isReadOnly: true,
    surface: DISPLAY_SURFACE,
  });

  const showLayoutControls = !isMobileReader;
  const pageLayout = useMemo(() => pageLayoutFromApi(pageLayoutRaw), [pageLayoutRaw]);
  const typographyResolved = resolveDocumentTypography(typography);
  const bodyFontFamily = typographyResolved.fontFamily;
  const notes = useMemo(() => notesFromDto(notesDto), [notesDto]);
  const [noteCitationStyle] = useState(() => readNoteCitationStyle(DISPLAY_SURFACE));

  const resolvedNotes = useMemo(
    (): ResolvedNotesResult =>
      canUseNotes ? requireHexabatzCoreWasm().resolveDocumentNotes(body, notes) : EMPTY_RESOLVED,
    [body, canUseNotes, notes],
  );

  const noopMarkdownChange = useCallback((_markdown: string) => undefined, []);

  const scrollToEndnote = useCallback(
    (noteId: string) => {
      const ed = editorRef.current;
      if (!ed) return;
      flashScrollToChapterEndnote(ed.view, noteId);
    },
    [editorRef],
  );

  const { editor, api, editWindow } = useDocumentTipTap({
    markdown: body,
    onMarkdownChange: noopMarkdownChange,
    editable: false,
    language,
    documentType,
    scrollContainerRef: canvasScrollRef,
    onNoteLinkClick: canUseNotes ? scrollToEndnote : undefined,
  });

  useDocumentViewAnchorRestore({
    editor,
    editorRef,
    effectiveViewMode,
    effectivePagesLayout,
    isReadOnly: true,
    viewAnchorRef,
    pendingEditCaretRef,
  });

  const outlineActive =
    showOutline && (isMobileReader ? mobileOutlineOpen : !desktopSidebarCollapsed);
  const outline = useDocumentOutline(body, outlineActive);

  const handleOutlineSelectLine = useCallback(
    (line: number) => {
      api.scrollToLine(line);
      if (isMobileReader) setMobileOutlineOpen(false);
    },
    [api, isMobileReader],
  );

  const scrollToCitation = useCallback(
    (noteId: string) => {
      if (!editor) return;
      const line = findResolvedNote(resolvedNotes, noteId)?.linkLines[0];
      if (line === undefined) return;
      void scrollVisualEditorToMarkdownLine(editor, body, line, {
        scrollRoot: canvasScrollRef.current,
      });
    },
    [editor, body, resolvedNotes],
  );

  const formatPagesRange = useCallback(
    (from: number, to: number) =>
      from === to
        ? t('documents.endnotesPage', { page: from })
        : t('documents.endnotesPages', { from, to }),
    [t],
  );

  useEditorExtensionSync({
    editor,
    canUseNotes,
    pageLayout,
    typography: typographyResolved.id,
    language,
    apiPageCount: pageCount > 0 ? pageCount : null,
    resolvedNotes,
    openNotePanel: scrollToCitation,
    editNoteLabel: t('documents.goToCitation'),
    notesLabel: t('documents.notes'),
    formatPagesRange,
    showEditAffordance: false,
  });

  return (
    <div
      className="public-document-reader relative flex min-h-0 flex-1 flex-col"
      data-testid="public-document-reader"
      data-mobile-reader={isMobileReader ? 'true' : 'false'}
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <PublicDocumentOutlineRail
          title={title}
          outline={outline}
          showOutline={showOutline}
          isMobileReader={isMobileReader}
          desktopSidebarCollapsed={desktopSidebarCollapsed}
          onCollapseDesktop={() => setDesktopSidebarCollapsed(true)}
          onSelectLine={handleOutlineSelectLine}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <PublicDocumentReaderHeader
            title={title}
            author={author}
            showOutline={showOutline}
            isMobileReader={isMobileReader}
            desktopSidebarCollapsed={desktopSidebarCollapsed}
            showLayoutControls={showLayoutControls}
            canUsePagesView={canUsePagesView}
            effectiveViewMode={effectiveViewMode}
            effectivePagesLayout={effectivePagesLayout}
            effectiveCanvasAlign={effectiveCanvasAlign}
            effectiveScrollWidth={effectiveScrollWidth}
            onOpenMobileOutline={() => setMobileOutlineOpen(true)}
            onExpandDesktopSidebar={() => setDesktopSidebarCollapsed(false)}
            onReaderLayoutChange={handleReaderLayoutChange}
            onCanvasAlignChange={handleCanvasAlignChange}
            onScrollWidthChange={handleScrollWidthChange}
          />
          <div className="public-document-reader__body flex min-h-0 flex-1 flex-col overflow-hidden">
            <DocumentPageCanvas
              ref={canvasScrollRef}
              pageLayout={pageLayout}
              viewMode={effectiveViewMode}
              pagesLayout={effectivePagesLayout}
              canvasAlign={effectiveCanvasAlign}
              scrollWidth={effectiveScrollWidth}
              pagePreset={pageLayout.preset}
              bodyFontFamily={bodyFontFamily}
              editWindowLoader={editWindow.loader}
              editWindowLoaderEpoch={editWindow.loaderEpoch}
              shellDataAttributes={{
                'data-typography': typographyResolved.id,
                'data-note-citation-style': noteCitationStyle,
                'data-language': language ?? '',
                lang: requireHexabatzCoreWasm().resolveTypographyLocaleId(language),
              }}
            >
              <EditorContent editor={editor} />
            </DocumentPageCanvas>
          </div>
        </div>
      </div>
      <PublicDocumentOutlineDrawer
        outline={outline}
        showOutline={showOutline}
        isMobileReader={isMobileReader}
        mobileOutlineOpen={mobileOutlineOpen}
        onCloseMobile={() => setMobileOutlineOpen(false)}
        onSelectLine={handleOutlineSelectLine}
      />
      <div
        className={clsx(
          'pointer-events-none absolute z-10',
          'bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))]',
          'right-[max(0.75rem,env(safe-area-inset-right,0px))]',
        )}
      >
        <div className="pointer-events-auto">
          <BrandMark />
        </div>
      </div>
    </div>
  );
}
