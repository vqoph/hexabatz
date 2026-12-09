import { useEffect, useId, useRef, useState } from 'react';
import type { CodexBrowseMode, CodexCanvasMode } from '@/components/DocumentCodex/types';
import { CodexBrowseModeToggle } from '@/components/DocumentCodex/panel/CodexBrowseModeToggle';
import { CodexCanvasModeToggle } from '@/components/DocumentCodex/panel/CodexCanvasModeToggle';
import type { CodexLayoutMenuStrategy } from '@/components/DocumentCodex/types';
import { ChevronRight, Maximize2, Minimize2, Search, Wand2, X } from 'lucide-react';
import type { CodexDocumentTag, CodexTagGroupCriterion } from '@/lib/codex/codex-auto-layout';
import { CloudSyncButton } from '@/components/CloudSyncButton';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import type { SaveStatus } from '@/components/CloudSyncButton';
import clsx from 'clsx';

export type CodexPanelHeaderProps = {
  mode: CodexCanvasMode;
  onSetMode: (mode: CodexCanvasMode) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  isReadOnly: boolean;
  isEditingCard: boolean;
  codexSaveStatus: SaveStatus;
  hasUnsavedCodexChanges: boolean;
  onSaveCodex: () => void;
  isSaveInteractionEnabled: boolean;
  isPanelExpanded: boolean;
  forceExpanded: boolean;
  isMobileViewport: boolean;
  onAutoLayout: (strategy: CodexLayoutMenuStrategy, tagCriterion?: CodexTagGroupCriterion) => void;
  canRestoreManualLayout: boolean;
  documentTags: readonly CodexDocumentTag[];
  tagGroupCriterion: CodexTagGroupCriterion;
  onTogglePanelSize: () => void;
  onClosePanel: () => void;
  browseMode: CodexBrowseMode;
  onBrowseModeChange: (mode: CodexBrowseMode) => void;
  showBrowseModeToggle: boolean;
};

const LAYOUT_STRATEGIES: CodexLayoutMenuStrategy[] = [
  'classicGrid',
  'byTag',
  'byLayer',
  'byRelation',
  'manual',
];

function layoutStrategyLabelKey(strategy: CodexLayoutMenuStrategy): string {
  switch (strategy) {
    case 'classicGrid':
      return 'codex.layoutClassicGrid';
    case 'byTag':
      return 'codex.layoutByTag';
    case 'byLayer':
      return 'codex.layoutByLayer';
    case 'byRelation':
      return 'codex.layoutByRelation';
    case 'manual':
      return 'codex.layoutManual';
  }
}

const menuItemClassName = clsx(
  'block w-full px-3 py-1.5 text-left text-xs',
  'text-text-primary hover:bg-surface-hover',
  'disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent',
);

export function CodexPanelHeader({
  mode,
  onSetMode,
  searchQuery,
  onSearchQueryChange,
  isReadOnly,
  isEditingCard,
  codexSaveStatus,
  hasUnsavedCodexChanges,
  onSaveCodex,
  isSaveInteractionEnabled,
  isPanelExpanded,
  forceExpanded,
  isMobileViewport,
  onAutoLayout,
  canRestoreManualLayout,
  documentTags,
  tagGroupCriterion,
  onTogglePanelSize,
  onClosePanel,
  browseMode,
  onBrowseModeChange,
  showBrowseModeToggle,
}: CodexPanelHeaderProps) {
  const t = useTranslations();
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [tagSubmenuOpen, setTagSubmenuOpen] = useState(false);
  const layoutMenuRef = useRef<HTMLDivElement>(null);
  const layoutMenuId = useId();
  const tagSubmenuId = useId();

  const closeLayoutMenu = () => {
    setLayoutMenuOpen(false);
    setTagSubmenuOpen(false);
  };

  useEffect(() => {
    if (!layoutMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (layoutMenuRef.current && !layoutMenuRef.current.contains(event.target as Node)) {
        setLayoutMenuOpen(false);
        setTagSubmenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLayoutMenuOpen(false);
        setTagSubmenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [layoutMenuOpen]);

  const applyLayout = (
    strategy: CodexLayoutMenuStrategy,
    tagCriterion?: CodexTagGroupCriterion,
  ) => {
    onAutoLayout(strategy, tagCriterion);
    closeLayoutMenu();
  };

  const primarySelected = tagGroupCriterion.mode === 'primary';

  return (
    <header className="flex flex-col gap-1 px-3 py-2 border-b border-border-default shrink-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
          {t('codex.title')}
        </h2>
        <div className="flex items-center gap-1 shrink-0">
          {!isReadOnly ? (
            <CloudSyncButton
              status={codexSaveStatus}
              hasUnsavedChanges={hasUnsavedCodexChanges}
              isInteractionEnabled={isSaveInteractionEnabled}
              onSync={onSaveCodex}
            />
          ) : null}
          <CodexCanvasModeToggle
            mode={mode}
            onSetMode={onSetMode}
            mobileOnlyWaterfall={isMobileViewport}
          />
          {showBrowseModeToggle ? (
            <CodexBrowseModeToggle
              browseMode={browseMode}
              onBrowseModeChange={onBrowseModeChange}
            />
          ) : null}
          {!isReadOnly && mode !== 'waterfall' ? (
            <div className="relative shrink-0" ref={layoutMenuRef}>
              <IconButton
                onClick={() => {
                  if (layoutMenuOpen) {
                    closeLayoutMenu();
                  } else {
                    setLayoutMenuOpen(true);
                  }
                }}
                title={t('codex.autoLayout')}
                aria-label={t('codex.autoLayout')}
                aria-expanded={layoutMenuOpen}
                aria-haspopup="menu"
                aria-controls={layoutMenuId}
                data-testid="codex-auto-layout-menu"
              >
                <Wand2 className={iconButtonIconClassName} aria-hidden />
              </IconButton>
              {layoutMenuOpen ? (
                <div
                  id={layoutMenuId}
                  role="menu"
                  className={clsx(
                    'absolute right-0 z-30 mt-1 min-w-44',
                    'rounded-lg border border-border-default bg-surface-solid py-1 shadow-lg',
                  )}
                >
                  {LAYOUT_STRATEGIES.map((strategy) => {
                    if (strategy === 'byTag') {
                      return (
                        <div key={strategy} className="relative">
                          <button
                            type="button"
                            role="menuitem"
                            aria-expanded={tagSubmenuOpen}
                            aria-haspopup="menu"
                            aria-controls={tagSubmenuId}
                            className={clsx(
                              menuItemClassName,
                              'flex items-center justify-between gap-2',
                            )}
                            data-testid="codex-layout-byTag"
                            onClick={() => setTagSubmenuOpen((open) => !open)}
                          >
                            <span>{t(layoutStrategyLabelKey(strategy))}</span>
                            <ChevronRight
                              className="w-3.5 h-3.5 shrink-0 text-text-secondary"
                              aria-hidden
                            />
                          </button>
                          {tagSubmenuOpen ? (
                            <div
                              id={tagSubmenuId}
                              role="menu"
                              className={clsx(
                                'absolute right-full top-0 z-40 mr-1 min-w-40 max-h-64 overflow-y-auto',
                                'rounded-lg border border-border-default bg-surface-solid py-1 shadow-lg',
                              )}
                              data-testid="codex-layout-byTag-submenu"
                            >
                              <button
                                type="button"
                                role="menuitemradio"
                                aria-checked={primarySelected}
                                className={clsx(
                                  menuItemClassName,
                                  primarySelected && 'font-semibold',
                                )}
                                data-testid="codex-layout-byTag-primary"
                                onClick={() => applyLayout('byTag', { mode: 'primary' })}
                              >
                                {t('codex.layoutByTagPrimary')}
                              </button>
                              {documentTags.map((tag) => {
                                const selected =
                                  tagGroupCriterion.mode === 'tag' &&
                                  tagGroupCriterion.tagKey === tag.key;
                                return (
                                  <button
                                    key={tag.key}
                                    type="button"
                                    role="menuitemradio"
                                    aria-checked={selected}
                                    className={clsx(menuItemClassName, selected && 'font-semibold')}
                                    data-testid={`codex-layout-byTag-tag-${tag.key}`}
                                    onClick={() =>
                                      applyLayout('byTag', {
                                        mode: 'tag',
                                        tagKey: tag.key,
                                        label: tag.label,
                                      })
                                    }
                                  >
                                    {tag.label}
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      );
                    }

                    const disabled = strategy === 'manual' && !canRestoreManualLayout;
                    return (
                      <button
                        key={strategy}
                        type="button"
                        role="menuitem"
                        disabled={disabled}
                        className={menuItemClassName}
                        data-testid={`codex-layout-${strategy}`}
                        onClick={() => {
                          if (disabled) return;
                          applyLayout(strategy);
                        }}
                      >
                        {t(layoutStrategyLabelKey(strategy))}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
          {!forceExpanded ? (
            <IconButton
              onClick={onTogglePanelSize}
              title={isPanelExpanded ? t('codex.shrinkPanel') : t('codex.expandPanel')}
              aria-label={isPanelExpanded ? t('codex.shrinkPanel') : t('codex.expandPanel')}
              data-testid="codex-panel-size-toggle"
            >
              {isPanelExpanded ? (
                <Minimize2 className={iconButtonIconClassName} aria-hidden />
              ) : (
                <Maximize2 className={iconButtonIconClassName} aria-hidden />
              )}
            </IconButton>
          ) : null}
          <IconButton
            onClick={onClosePanel}
            title={t('codex.closeColumn')}
            aria-label={t('codex.closeColumn')}
          >
            <X className={iconButtonIconClassName} aria-hidden />
          </IconButton>
        </div>
      </div>
      {!isEditingCard ? (
        <label className="relative block">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary"
            aria-hidden
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={t('codex.searchPlaceholder')}
            className="w-full text-xs rounded-md border border-border-default bg-transparent pl-8 pr-2 py-1.5 outline-none focus:ring-1 focus:ring-accent"
            data-testid="codex-card-search"
          />
        </label>
      ) : null}
      {mode === 'mindmap' ? (
        <p
          className="text-[0.6875rem] text-text-secondary leading-snug px-0.5"
          data-testid="codex-link-hint"
        >
          {t('codex.linkCardsHint')}
        </p>
      ) : null}
    </header>
  );
}
