import { useRef } from 'react';
import clsx from 'clsx';
import type { Editor } from '@tiptap/react';
import { BookMarked, History, Search, Settings, Menu, ChevronsRight } from 'lucide-react';
import { CloudSyncButton } from '@/components/CloudSyncButton';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import type {
  RichTextEditorCodexChromeWire,
  RichTextEditorManuscriptMetaWire,
  RichTextEditorPersistenceWire,
  RichTextEditorShellWire,
} from '../types/documentWire';
import { EditorToolbar } from './EditorToolbar';
import { ModeToggle } from './EditorModeToggle';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import { DocumentEditorViewOptionsMenu } from './DocumentEditorViewOptionsMenu';
import type { DocumentEditorLayoutControlsProps } from './DocumentEditorLayoutControls';
import { useIsToolbarNarrow } from '../hooks/chrome/useIsToolbarNarrow';

type DocumentEditorChromeProps = {
  /** Phone-width browser viewport — drawer nav only. */
  isMobileViewport: boolean;
  /** Compact chrome + reader layout (viewport or narrow editor pane). */
  isMobileEditorLayout: boolean;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  editor: Editor | null;
  visualEditable: boolean;
  onInsertChapter: () => void;
  onInsertNote: () => void;
  onFoldAllNotes?: () => void;
  allNotesCollapsed: boolean;
  viewOptions: Omit<DocumentEditorLayoutControlsProps, 'mode'>;
  onOpenFind: () => void;
  onOpenSettings: () => void;
  isReadOnly: boolean;
  manuscriptMeta: RichTextEditorManuscriptMetaWire;
  persistence: Pick<RichTextEditorPersistenceWire, 'onSave' | 'saveStatus' | 'hasUnsavedChanges'>;
  shell: RichTextEditorShellWire;
  codexChrome: RichTextEditorCodexChromeWire;
};

/** Editor header; document-level chrome state is injected via props. */
export function DocumentEditorChrome({
  isMobileViewport,
  isMobileEditorLayout,
  mode,
  onModeChange,
  editor,
  visualEditable,
  onInsertChapter,
  onInsertNote,
  onFoldAllNotes,
  allNotesCollapsed,
  viewOptions,
  onOpenFind,
  onOpenSettings,
  isReadOnly,
  manuscriptMeta,
  persistence,
  shell,
  codexChrome,
}: DocumentEditorChromeProps) {
  const t = useTranslations();
  const { metadata } = manuscriptMeta;
  const { documentType, editorAddons } = metadata;
  const { onSave, saveStatus, hasUnsavedChanges } = persistence;
  const {
    isDesktopSidebarCollapsed,
    toggleMobileNav,
    expandDesktopSidebar,
    isHistoryPanelOpen,
    openHistoryPanel,
    closeHistoryPanel,
  } = shell;
  const { canHaveCodex, codexOpen, toggleCodex } = codexChrome;
  const toolbarRef = useRef<HTMLElement>(null);
  const { collapseFormatGroups } = useIsToolbarNarrow(toolbarRef);
  const collapseGroups = isMobileEditorLayout || collapseFormatGroups;

  return (
    <header
      ref={toolbarRef}
      className={clsx(
        // BEM hooks: ResizeObserver (useIsToolbarNarrow) + mobile safe-area CSS remnant.
        'document-editor-chrome',
        'flex min-w-0 flex-nowrap items-center justify-start gap-3',
        'border-b border-border-default bg-surface px-4 py-2',
        'shadow-[0_1px_0_rgb(0_0_0/0.03)] dark:shadow-none',
        'sm:gap-[0.85rem] sm:px-6 sm:py-[0.65rem]',
      )}
    >
      {isMobileViewport ? (
        <IconButton
          onClick={toggleMobileNav}
          title={t('sidebar.openNav')}
          aria-label={t('sidebar.openNav')}
          data-testid="document-mobile-nav"
        >
          <Menu className={iconButtonIconClassName} aria-hidden />
        </IconButton>
      ) : isDesktopSidebarCollapsed ? (
        <IconButton
          onClick={expandDesktopSidebar}
          title={t('sidebar.expandSidebar')}
          aria-label={t('sidebar.expandSidebar')}
          data-testid="document-expand-sidebar"
        >
          <ChevronsRight className={iconButtonIconClassName} aria-hidden />
        </IconButton>
      ) : null}
      <div
        className={clsx(
          'document-editor-chrome__tools',
          'flex min-w-0 flex-1 flex-nowrap items-center gap-2',
          'overflow-x-auto overscroll-x-contain scrollbar-none',
          '[&::-webkit-scrollbar]:hidden',
        )}
      >
        <EditorToolbar
          editor={editor}
          mode={mode}
          disabled={!visualEditable}
          documentType={documentType}
          editorAddons={editorAddons}
          onInsertChapter={onInsertChapter}
          onInsertNote={onInsertNote}
          onFoldAllNotes={onFoldAllNotes}
          allNotesCollapsed={allNotesCollapsed}
          collapseGroups={collapseGroups}
        />
      </div>
      <div
        className={clsx(
          'document-editor-chrome__actions',
          'ml-auto flex shrink-0 items-center justify-start gap-1',
        )}
      >
        <ModeToggle mode={mode} onChange={onModeChange} />
        <DocumentEditorViewOptionsMenu {...viewOptions} mode={mode} />
        {!isMobileViewport && isDesktopSidebarCollapsed ? <ThemeSwitcher compact /> : null}
        <IconButton
          onClick={onOpenFind}
          title={t('documents.findInDocument')}
          aria-label={t('documents.findInDocument')}
          data-testid="document-find"
        >
          <Search className={iconButtonIconClassName} aria-hidden />
        </IconButton>
        <IconButton
          onClick={isHistoryPanelOpen ? closeHistoryPanel : openHistoryPanel}
          title={t('documents.historyTitle')}
          aria-label={t('documents.historyTitle')}
          aria-pressed={isHistoryPanelOpen}
          data-testid="document-history-toggle"
        >
          <History className={iconButtonIconClassName} aria-hidden />
        </IconButton>
        {canHaveCodex ? (
          <IconButton
            onClick={toggleCodex}
            title={t('codex.title')}
            aria-label={t('codex.title')}
            aria-pressed={codexOpen}
            data-testid="document-codex-toggle"
          >
            <BookMarked className={iconButtonIconClassName} aria-hidden />
          </IconButton>
        ) : null}
        <IconButton
          onClick={onOpenSettings}
          title={t('documents.documentSettings')}
          aria-label={t('documents.documentSettings')}
          data-testid="document-settings"
        >
          <Settings className={iconButtonIconClassName} aria-hidden />
        </IconButton>
        {onSave && (
          <CloudSyncButton
            status={saveStatus}
            hasUnsavedChanges={hasUnsavedChanges}
            isInteractionEnabled={!isReadOnly}
            onSync={onSave}
          />
        )}
      </div>
    </header>
  );
}
