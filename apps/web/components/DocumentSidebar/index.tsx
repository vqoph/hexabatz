import Link from 'next/link';
import clsx from 'clsx';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronUp, Download, UserRound, X } from 'lucide-react';
import {
  canDocumentHaveChapters,
  canDocumentHaveNotes,
  type CodexFile,
  type DocumentNoteRecord,
  type DocumentPageLayout,
  type DocumentType,
} from 'ts-shared';
import type { DocumentTypographyId } from '@/lib/document-metadata/document-typography';
import { useTranslations } from '@/i18n/hooks';
import { DocumentOutlineNav, useDocumentOutline } from '@/components/DocumentOutline';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useMobileViewport } from '@/hooks/useMobileViewport';
import { downloadDocumentPackage } from '@/lib/document-metadata/document-package-download';
import { useToast } from '@/providers/ToastProvider';
import {
  downloadBlob,
  exportDocumentFile,
  type DocumentExportFormat,
} from '@/store/api/document-exchange';
import { SidebarHeader } from './SidebarHeader';
import './DocumentSidebar.css';

export type DocumentSidebarMetadata = {
  title: string;
  author: string;
  language: string;
  typography: DocumentTypographyId;
  pageLayout: DocumentPageLayout;
  documentType: DocumentType;
};

export type DocumentSidebarAccordionProps = {
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
};

export type DocumentSidebarProps = {
  documentId: string;
  debouncedContent: string;
  manuscriptNotes: DocumentNoteRecord[];
  /** Live Codex to include in `.hexabatz` export; omit when empty / unsupported. */
  codex?: CodexFile;
  metadata: DocumentSidebarMetadata;
  scrollToLine: (line: number) => void;
  isMobileNavOpen: boolean;
  closeMobileNav: () => void;
  isDesktopSidebarCollapsed: boolean;
  collapseDesktopSidebar: () => void;
  renderNotesSection: (accordion: DocumentSidebarAccordionProps) => ReactNode;
};

const API_EXPORT_OPTIONS: ReadonlyArray<{
  format: DocumentExportFormat;
  labelKey:
    | 'documents.exportFormatWord'
    | 'documents.exportFormatOdt'
    | 'documents.exportFormatRtf'
    | 'documents.exportFormatMarkdown'
    | 'documents.exportFormatPdf'
    | 'documents.exportFormatEpub';
  testId: string;
}> = [
  { format: 'docx', labelKey: 'documents.exportFormatWord', testId: 'document-export-docx' },
  { format: 'odt', labelKey: 'documents.exportFormatOdt', testId: 'document-export-odt' },
  { format: 'rtf', labelKey: 'documents.exportFormatRtf', testId: 'document-export-rtf' },
  { format: 'md', labelKey: 'documents.exportFormatMarkdown', testId: 'document-export-md' },
  { format: 'pdf', labelKey: 'documents.exportFormatPdf', testId: 'document-export-pdf' },
  { format: 'epub', labelKey: 'documents.exportFormatEpub', testId: 'document-export-epub' },
];

export function DocumentSidebar({
  documentId,
  debouncedContent,
  manuscriptNotes,
  codex,
  metadata,
  scrollToLine,
  isMobileNavOpen,
  closeMobileNav,
  isDesktopSidebarCollapsed,
  collapseDesktopSidebar,
  renderNotesSection,
}: DocumentSidebarProps) {
  const t = useTranslations();
  const isMobile = useMobileViewport();
  const [expandedSection, setExpandedSection] = useState<'outline' | 'notes' | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const { documentType, title: documentTitle } = metadata;
  const { showToast } = useToast();
  const showOutline = canDocumentHaveChapters(documentType);
  const showNotes = canDocumentHaveNotes(documentType);

  // Desktop rail: expanded unless user collapsed. Mobile: drawer via context.
  const sidebarOpen = isMobile ? isMobileNavOpen : !isDesktopSidebarCollapsed;
  const outline = useDocumentOutline(debouncedContent, sidebarOpen && showOutline);

  useEffect(() => {
    if (!isMobile) return;
    // Leaving mobile width should not leave a stale overlay flag.
    closeMobileNav();
  }, [isMobile, closeMobileNav]);

  // Lock body scroll while the iOS-style drawer is open.
  useEffect(() => {
    if (!isMobile || !isMobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobile, isMobileNavOpen]);

  useEffect(() => {
    if (!exportMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  const handleSelectOutline = (line: number) => {
    scrollToLine(line);
  };

  const handleExportHexabatz = () => {
    setExportMenuOpen(false);
    try {
      downloadDocumentPackage({
        title: documentTitle || 'document',
        author: metadata.author || undefined,
        language: metadata.language,
        typography: metadata.typography,
        documentType: metadata.documentType,
        pageLayout: metadata.pageLayout,
        body: debouncedContent,
        notes: manuscriptNotes,
        ...(codex !== undefined ? { codex } : {}),
      });
      showToast('saved', t('documents.exportSuccess'));
    } catch {
      showToast('error', t('documents.exportFailed'));
    }
  };

  const handleExportFormat = async (format: DocumentExportFormat) => {
    setExportMenuOpen(false);
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { blob, filename } = await exportDocumentFile(documentId, format, {
        title: documentTitle || 'document',
      });
      downloadBlob(blob, filename);
      showToast('saved', t('documents.exportSuccess'));
    } catch {
      showToast('error', t('documents.exportFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  if ((!isMobile && isDesktopSidebarCollapsed) || (isMobile && !isMobileNavOpen)) {
    return null;
  }

  const panel = (
    <aside
      data-testid="document-sidebar"
      data-document-id={documentId}
      data-mobile-drawer={isMobile ? 'true' : 'false'}
      className={clsx(
        'flex flex-col min-h-0',
        isMobile
          ? [
              'relative z-1 h-full max-w-full',
              'w-[min(18.5rem,calc(100vw-2.5rem))]',
              'pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]',
              // Opaque panel: --surface is glass in dark mode and would show the editor through.
              'bg-surface-solid',
              'shadow-[4px_0_24px_rgb(0_0_0_/0.18)]',
              'document-sidebar-drawer-in',
              'scroll-chain-none',
            ]
          : [
              'relative w-(--document-sidebar-width) shrink-0',
              'border-r border-border-default bg-surface',
              'scroll-chain-none',
            ],
      )}
    >
      {isMobile ? (
        <div
          className={clsx(
            'flex items-center justify-between gap-3',
            'px-4 py-[0.85rem]',
            'border-b border-border-default bg-surface-solid',
          )}
        >
          <h2
            className="m-0 min-w-0 flex-1 truncate text-sm font-semibold text-text-primary"
            title={documentTitle || 'Document'}
          >
            {documentTitle || 'Document'}
          </h2>
          <IconButton
            onClick={closeMobileNav}
            aria-label={t('sidebar.closeNav')}
            data-testid="document-sidebar-close"
          >
            <X className={iconButtonIconClassName} aria-hidden />
          </IconButton>
        </div>
      ) : (
        <SidebarHeader title={documentTitle || 'Document'} onCollapse={collapseDesktopSidebar} />
      )}

      <div className="px-4 pt-3 shrink-0">
        <Link
          href="/documents"
          className={clsx([
            'inline-flex items-center gap-1.5',
            'text-xs font-medium',
            'text-accent-text hover:text-accent-hover',
          ])}
          onClick={() => {
            if (isMobile) closeMobileNav();
          }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('documents.backToDocuments')}
        </Link>
      </div>

      <nav className="flex flex-1 min-h-0 flex-col overflow-hidden p-4 gap-4">
        {showOutline ? (
          <DocumentOutlineNav
            outline={outline}
            onSelectLine={handleSelectOutline}
            expanded={expandedSection === 'outline'}
            onExpandedChange={(next) => setExpandedSection(next ? 'outline' : null)}
          />
        ) : null}

        {showNotes
          ? renderNotesSection({
              expanded: expandedSection === 'notes',
              onExpandedChange: (next) => setExpandedSection(next ? 'notes' : null),
            })
          : null}
      </nav>

      <div className="shrink-0 px-4 pb-3 pt-1 space-y-2">
        <div className="relative" ref={exportMenuRef}>
          <button
            type="button"
            onClick={() => setExportMenuOpen((open) => !open)}
            disabled={isExporting}
            aria-expanded={exportMenuOpen}
            aria-haspopup="menu"
            aria-controls="document-export-menu"
            aria-label={t('documents.exportFormats')}
            data-testid="document-export"
            className={clsx([
              'w-full inline-flex items-center gap-2',
              'px-2 py-2 rounded-md',
              'text-sm font-medium',
              'text-text-secondary',
              'hover:bg-surface-hover hover:text-text-primary',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
              'transition-colors',
              'disabled:opacity-60',
            ])}
          >
            <Download className="w-4 h-4" />
            <span className="flex-1 text-left">
              {isExporting ? t('documents.exporting') : t('documents.exportDocument')}
            </span>
            <ChevronUp
              className={clsx(
                'w-3.5 h-3.5 transition-transform',
                exportMenuOpen ? 'rotate-0' : 'rotate-180',
              )}
              aria-hidden
            />
          </button>
          {exportMenuOpen ? (
            <div
              id="document-export-menu"
              role="menu"
              data-testid="document-export-menu"
              className={clsx([
                'absolute left-0 right-0 bottom-full z-20 mb-1',
                'min-w-40 py-1',
                'bg-surface-solid',
                'rounded-lg border border-border-default',
                'shadow-lg',
                'scroll-chain-none',
              ])}
            >
              <button
                role="menuitem"
                type="button"
                onClick={handleExportHexabatz}
                data-testid="document-export-hexabatz"
                className={clsx([
                  'block w-full text-left',
                  'px-3 py-2',
                  'text-sm text-text-primary',
                  'hover:bg-surface-hover cursor-pointer',
                ])}
              >
                {t('documents.exportFormatHexabatz')}
              </button>
              {API_EXPORT_OPTIONS.map(({ format, labelKey, testId }) => (
                <button
                  key={format}
                  role="menuitem"
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    void handleExportFormat(format);
                  }}
                  data-testid={testId}
                  className={clsx([
                    'block w-full text-left',
                    'px-3 py-2',
                    'text-sm text-text-primary',
                    'hover:bg-surface-hover cursor-pointer',
                    'disabled:opacity-50 disabled:cursor-not-allowed',
                  ])}
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <ThemeSwitcher />
      </div>

      <div className={clsx(['shrink-0 px-4 py-3 border-t border-border-default'])}>
        <Link
          href="/profile"
          data-testid="document-sidebar-profile"
          className={clsx([
            'inline-flex items-center gap-2',
            'text-sm font-medium',
            'text-text-secondary',
            'hover:text-accent-text',
            'transition-colors',
          ])}
          onClick={() => {
            if (isMobile) closeMobileNav();
          }}
        >
          <UserRound className="w-4 h-4" />
          {t('common.profile')}
        </Link>
      </div>
    </aside>
  );

  if (!isMobile) {
    return panel;
  }

  return (
    <div className="fixed inset-0 z-50 flex" data-testid="document-sidebar-drawer">
      <button
        type="button"
        className={clsx(
          'absolute inset-0 cursor-pointer border-0 p-0 m-0',
          'bg-black/28',
          'document-sidebar-backdrop-in',
        )}
        aria-label={t('sidebar.closeNav')}
        onClick={closeMobileNav}
        data-testid="document-sidebar-backdrop"
      />
      {panel}
    </div>
  );
}
