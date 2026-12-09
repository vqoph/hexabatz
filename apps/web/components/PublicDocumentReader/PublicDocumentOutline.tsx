import { useEffect } from 'react';
import { SidebarHeader } from '@/components/DocumentSidebar/SidebarHeader';
import { DocumentOutlineNav } from '@/components/DocumentOutline';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useTranslations } from '@/i18n/hooks';
import type { DocumentOutline } from 'ts-shared';

type PublicDocumentOutlineProps = {
  title: string;
  outline: DocumentOutline;
  showOutline: boolean;
  isMobileReader: boolean;
  desktopSidebarCollapsed: boolean;
  mobileOutlineOpen: boolean;
  onCollapseDesktop: () => void;
  onCloseMobile: () => void;
  onSelectLine: (line: number) => void;
};

export function PublicDocumentOutlineRail({
  title,
  outline,
  showOutline,
  isMobileReader,
  desktopSidebarCollapsed,
  onCollapseDesktop,
  onSelectLine,
}: Omit<PublicDocumentOutlineProps, 'mobileOutlineOpen' | 'onCloseMobile'>) {
  if (!showOutline || isMobileReader || desktopSidebarCollapsed) return null;

  return (
    <aside
      data-testid="public-document-outline-sidebar"
      className="relative flex w-(--document-sidebar-width) shrink-0 flex-col min-h-0 border-r border-border-default bg-surface scroll-chain-none"
    >
      <SidebarHeader title={title} onCollapse={onCollapseDesktop} />
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
        <DocumentOutlineNav outline={outline} onSelectLine={onSelectLine} />
      </nav>
      <div className="shrink-0 px-4 pb-3 pt-1">
        <ThemeSwitcher />
      </div>
    </aside>
  );
}

export function PublicDocumentOutlineDrawer({
  outline,
  showOutline,
  isMobileReader,
  mobileOutlineOpen,
  onCloseMobile,
  onSelectLine,
}: Omit<PublicDocumentOutlineProps, 'title' | 'desktopSidebarCollapsed' | 'onCollapseDesktop'>) {
  const t = useTranslations();

  useEffect(() => {
    if (!isMobileReader || !mobileOutlineOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [isMobileReader, mobileOutlineOpen, onCloseMobile]);

  if (!showOutline || !isMobileReader || !mobileOutlineOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex" data-testid="public-document-outline-drawer">
      <button
        type="button"
        className="absolute inset-0 cursor-pointer border-0 bg-black/45"
        aria-label={t('common.close')}
        onClick={onCloseMobile}
      />
      <aside className="relative z-1 flex h-full w-[min(90vw,22rem)] max-w-full flex-col bg-surface-solid shadow-[4px_0_24px_rgb(0_0_0_/0.15)] scroll-chain-none">
        <SidebarHeader title={t('documents.outline')} onCollapse={onCloseMobile} />
        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
          <DocumentOutlineNav outline={outline} onSelectLine={onSelectLine} />
        </nav>
      </aside>
    </div>
  );
}
