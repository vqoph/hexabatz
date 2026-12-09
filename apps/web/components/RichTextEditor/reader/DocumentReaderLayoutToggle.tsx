import { useTranslations } from '@/i18n/hooks';
import clsx from 'clsx';
import { Columns2, File, Rows3 } from 'lucide-react';
import type { DocumentPagesLayout } from '@/lib/document-display/document-pages-layout';
import type { DocumentViewMode } from '@/lib/document-display/document-view-mode';
import {
  editorModeToggleBtnClassName,
  editorModeToggleBtnReaderClassName,
  editorModeToggleClassName,
  editorModeToggleIconClassName,
} from '../helpers/editorModeToggleClasses';

export type ReaderLayoutChoice = 'scroll' | 'pages-single' | 'pages-facing';

export function readerLayoutChoice(
  viewMode: DocumentViewMode,
  pagesLayout: DocumentPagesLayout,
): ReaderLayoutChoice {
  if (viewMode !== 'pages') return 'scroll';
  return pagesLayout === 'facing' ? 'pages-facing' : 'pages-single';
}

export function DocumentReaderLayoutToggle({
  viewMode,
  pagesLayout,
  onChange,
}: {
  viewMode: DocumentViewMode;
  pagesLayout: DocumentPagesLayout;
  onChange: (choice: ReaderLayoutChoice) => void;
}) {
  const t = useTranslations();
  const active = readerLayoutChoice(viewMode, pagesLayout);

  return (
    <div
      className={editorModeToggleClassName}
      role="group"
      aria-label={t('documents.viewLayout')}
      data-testid="document-reader-layout-toggle"
    >
      <button
        type="button"
        data-testid="document-view-scroll"
        aria-pressed={active === 'scroll'}
        aria-label={t('documents.viewLayoutScroll')}
        title={t('documents.viewLayoutScroll')}
        onClick={() => onChange('scroll')}
        className={editorModeToggleBtnClassName}
      >
        <Rows3 className={editorModeToggleIconClassName} aria-hidden />
      </button>
      <button
        type="button"
        data-testid="document-view-pages"
        aria-pressed={active === 'pages-single'}
        aria-label={t('documents.viewLayoutPages')}
        title={t('documents.viewLayoutPages')}
        onClick={() => onChange('pages-single')}
        className={clsx(editorModeToggleBtnClassName, editorModeToggleBtnReaderClassName)}
      >
        <File className={editorModeToggleIconClassName} aria-hidden />
      </button>
      <button
        type="button"
        data-testid="document-pages-layout-facing"
        aria-pressed={active === 'pages-facing'}
        aria-label={t('documents.pagesLayoutFacing')}
        title={t('documents.pagesLayoutFacing')}
        onClick={() => onChange('pages-facing')}
        className={clsx(editorModeToggleBtnClassName, editorModeToggleBtnReaderClassName)}
      >
        <Columns2 className={editorModeToggleIconClassName} aria-hidden />
      </button>
    </div>
  );
}
