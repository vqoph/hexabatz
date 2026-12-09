import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { DocumentShellValue } from '@/lib/document-editor/public-types';
import { createRequiredContext } from '@/lib/platform/createRequiredContext';

export type { DocumentShellValue };

const [ShellProviderInner, useDocumentShellContext] =
  createRequiredContext<DocumentShellValue>('useDocumentShellContext');

export { useDocumentShellContext };

type UseDocumentShellOptions = {
  /** Clear competing UI (e.g. active note) before opening history. */
  onBeforeOpenHistory?: () => void;
};

function useDocumentShell(options: UseDocumentShellOptions = {}): DocumentShellValue {
  const { onBeforeOpenHistory } = options;
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useState(false);

  const closeMobileNav = useCallback(() => setIsMobileNavOpen(false), []);
  const toggleMobileNav = useCallback(() => setIsMobileNavOpen((open) => !open), []);
  const collapseDesktopSidebar = useCallback(() => setIsDesktopSidebarCollapsed(true), []);
  const expandDesktopSidebar = useCallback(() => setIsDesktopSidebarCollapsed(false), []);

  const openHistoryPanel = useCallback(() => {
    onBeforeOpenHistory?.();
    setIsMobileNavOpen(false);
    setIsHistoryPanelOpen(true);
  }, [onBeforeOpenHistory]);

  const closeHistoryPanel = useCallback(() => {
    setIsHistoryPanelOpen(false);
  }, []);

  return useMemo(
    (): DocumentShellValue => ({
      isMobileNavOpen,
      closeMobileNav,
      toggleMobileNav,
      isDesktopSidebarCollapsed,
      collapseDesktopSidebar,
      expandDesktopSidebar,
      isHistoryPanelOpen,
      openHistoryPanel,
      closeHistoryPanel,
    }),
    [
      isMobileNavOpen,
      closeMobileNav,
      toggleMobileNav,
      isDesktopSidebarCollapsed,
      collapseDesktopSidebar,
      expandDesktopSidebar,
      isHistoryPanelOpen,
      openHistoryPanel,
      closeHistoryPanel,
    ],
  );
}

type DocumentShellProviderProps = {
  /** Storybook / tests: inject a controlled value instead of owning chrome state. */
  value?: DocumentShellValue;
  onBeforeOpenHistory?: () => void;
  children: ReactNode;
};

export function DocumentShellProvider({
  value: valueOverride,
  onBeforeOpenHistory,
  children,
}: DocumentShellProviderProps) {
  const owned = useDocumentShell({ onBeforeOpenHistory });
  const value = valueOverride ?? owned;
  return <ShellProviderInner value={value}>{children}</ShellProviderInner>;
}
