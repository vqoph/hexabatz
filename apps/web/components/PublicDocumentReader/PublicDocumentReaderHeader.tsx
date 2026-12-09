import clsx from 'clsx';
import { Menu, ChevronsRight } from 'lucide-react';
import { CanvasAlignToggle } from '@/components/RichTextEditor/reader/DocumentCanvasAlignToggle';
import {
  DocumentReaderLayoutToggle,
  type ReaderLayoutChoice,
} from '@/components/RichTextEditor/reader/DocumentReaderLayoutToggle';
import { DocumentScrollWidthToggle } from '@/components/RichTextEditor/reader/DocumentScrollWidthToggle';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import type { DocumentCanvasAlign } from '@/lib/document-display/document-canvas-align';
import type { DocumentPagesLayout } from '@/lib/document-display/document-pages-layout';
import type { DocumentScrollWidth } from '@/lib/document-display/document-scroll-width';
import type { DocumentViewMode } from '@/lib/document-display/document-view-mode';

type PublicDocumentReaderHeaderProps = {
  title: string;
  author?: string;
  showOutline: boolean;
  isMobileReader: boolean;
  desktopSidebarCollapsed: boolean;
  showLayoutControls: boolean;
  canUsePagesView: boolean;
  effectiveViewMode: DocumentViewMode;
  effectivePagesLayout: DocumentPagesLayout;
  effectiveCanvasAlign: DocumentCanvasAlign;
  effectiveScrollWidth: DocumentScrollWidth;
  onOpenMobileOutline: () => void;
  onExpandDesktopSidebar: () => void;
  onReaderLayoutChange: (choice: ReaderLayoutChoice) => void;
  onCanvasAlignChange: (align: DocumentCanvasAlign) => void;
  onScrollWidthChange: (width: DocumentScrollWidth) => void;
};

export function PublicDocumentReaderHeader({
  title,
  author,
  showOutline,
  isMobileReader,
  desktopSidebarCollapsed,
  showLayoutControls,
  canUsePagesView,
  effectiveViewMode,
  effectivePagesLayout,
  effectiveCanvasAlign,
  effectiveScrollWidth,
  onOpenMobileOutline,
  onExpandDesktopSidebar,
  onReaderLayoutChange,
  onCanvasAlignChange,
  onScrollWidthChange,
}: PublicDocumentReaderHeaderProps) {
  const t = useTranslations();

  return (
    <header
      className={clsx(
        'flex flex-wrap items-center gap-x-4 gap-y-2',
        'bg-transparent border-b border-border-default',
        'px-[max(1rem,env(safe-area-inset-left,0px))]',
        'pr-[max(1rem,env(safe-area-inset-right,0px))]',
        'pt-[max(0.65rem,env(safe-area-inset-top,0px))]',
        'pb-2.5',
        'md:flex-nowrap md:px-5 md:pt-[max(0.75rem,env(safe-area-inset-top,0px))] md:pb-3',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            {showOutline && isMobileReader ? (
              <IconButton
                data-testid="public-document-outline-menu"
                aria-label={t('sidebar.openOutlineMenu')}
                onClick={onOpenMobileOutline}
              >
                <Menu className={iconButtonIconClassName} aria-hidden />
              </IconButton>
            ) : null}
            {showOutline && !isMobileReader && desktopSidebarCollapsed ? (
              <IconButton
                data-testid="public-document-expand-sidebar"
                aria-label={t('sidebar.expandSidebar')}
                onClick={onExpandDesktopSidebar}
              >
                <ChevronsRight className={iconButtonIconClassName} aria-hidden />
              </IconButton>
            ) : null}
            <div className="min-w-0 flex-1">
              <h1 className="m-0 min-w-0 truncate text-base font-semibold leading-snug text-text-primary md:text-[1.0625rem]">
                {title}
              </h1>
              {author ? (
                <p className="m-0 truncate text-[0.8125rem] leading-snug text-text-secondary">
                  {t('documents.by')} {author}
                </p>
              ) : null}
            </div>
            {isMobileReader ? (
              <div className="ml-auto flex shrink-0 items-center">
                <ThemeSwitcher compact />
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {showLayoutControls ? (
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
          {effectiveViewMode === 'scroll' ? (
            <DocumentScrollWidthToggle
              scrollWidth={effectiveScrollWidth}
              onChange={onScrollWidthChange}
            />
          ) : null}
          {canUsePagesView ? (
            <DocumentReaderLayoutToggle
              viewMode={effectiveViewMode}
              pagesLayout={effectivePagesLayout}
              onChange={onReaderLayoutChange}
            />
          ) : null}
          <CanvasAlignToggle canvasAlign={effectiveCanvasAlign} onChange={onCanvasAlignChange} />
          {!showOutline || desktopSidebarCollapsed ? (
            <div className="flex shrink-0 items-center md:min-w-42">
              <ThemeSwitcher />
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
