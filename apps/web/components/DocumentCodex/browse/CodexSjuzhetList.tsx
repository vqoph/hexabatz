import { useMemo } from 'react';
import clsx from 'clsx';
import { Plus } from 'lucide-react';
import type { CodexCard } from 'ts-shared';
import { partitionSjuzhetMembers } from 'ts-shared';
import { CodexCardPostItButton } from '@/components/DocumentCodex/post-it/CodexCardPostIt';
import { useTranslations } from '@/i18n/hooks';

export type CodexSjuzhetListProps = {
  cards: CodexCard[];
  expandedCardId: string | null;
  isReadOnly: boolean;
  isMobileViewport: boolean;
  onSelectCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onAssignSjuzhetLayer: (cardId: string) => void;
  onCreateCard: () => void;
};

export function CodexSjuzhetList({
  cards,
  expandedCardId,
  isReadOnly,
  isMobileViewport,
  onSelectCard,
  onDeleteCard,
  onAssignSjuzhetLayer,
  onCreateCard,
}: CodexSjuzhetListProps) {
  const t = useTranslations();
  const { sjuzhetLayer, unsetLayer } = useMemo(() => partitionSjuzhetMembers(cards), [cards]);
  const layout = isMobileViewport ? 'list' : 'grid';
  const canCreate = !isReadOnly;
  const isEmpty = sjuzhetLayer.length === 0 && unsetLayer.length === 0;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col">
      <p className="shrink-0 px-3 pt-2 text-[11px] leading-snug text-text-secondary">
        {t('codex.sjuzhetViewHint')}
      </p>
      <div
        className={`document-codex-panel__waterfall document-codex-column__scroll flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 ${
          canCreate ? 'pb-20' : ''
        }`}
        data-testid="codex-sjuzhet-list"
      >
        {isEmpty ? (
          <p className="text-xs text-text-secondary px-1 pt-2">{t('codex.sjuzhetViewEmpty')}</p>
        ) : (
          <div className="flex flex-col gap-4 pt-1">
            {sjuzhetLayer.length > 0 ? (
              <section aria-label={t('codex.sjuzhetViewSjuzhetSection')}>
                <div
                  className={clsx(
                    'document-codex-panel__waterfall-grid',
                    layout === 'grid' && 'codex-tile-grid',
                  )}
                  data-layout={layout}
                >
                  {sjuzhetLayer.map((card, index) => (
                    <CodexCardPostItButton
                      key={card.id}
                      card={card}
                      selected={expandedCardId === card.id}
                      tiltVariant={index % 2 === 0 ? 'a' : 'b'}
                      onSelect={() => onSelectCard(card.id)}
                      onDelete={isReadOnly ? undefined : () => onDeleteCard(card.id)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {unsetLayer.length > 0 ? (
              <section aria-label={t('codex.sjuzhetViewUnsetSection')}>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary px-1 mb-2">
                  {t('codex.sjuzhetViewUnsetSection')}
                </h3>
                <div
                  className={clsx(
                    'document-codex-panel__waterfall-grid',
                    layout === 'grid' && 'codex-tile-grid',
                  )}
                  data-layout={layout}
                >
                  {unsetLayer.map((card, index) => (
                    <div key={card.id} className="flex min-w-0 flex-col gap-1">
                      <CodexCardPostItButton
                        card={card}
                        selected={expandedCardId === card.id}
                        tiltVariant={index % 2 === 0 ? 'a' : 'b'}
                        onSelect={() => onSelectCard(card.id)}
                        onDelete={isReadOnly ? undefined : () => onDeleteCard(card.id)}
                      />
                      {!isReadOnly ? (
                        <button
                          type="button"
                          onClick={() => onAssignSjuzhetLayer(card.id)}
                          className="self-start rounded px-1.5 py-0.5 text-[11px] text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                          data-testid={`codex-sjuzhet-assign-layer-${card.id}`}
                        >
                          {t('codex.sjuzhetViewAssignLayer')}
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
      {canCreate ? (
        <button
          type="button"
          onClick={onCreateCard}
          className="absolute right-4 bottom-4 z-10 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-accent text-text-on-accent shadow-md transition-transform hover:bg-accent-hover hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          title={t('codex.newCard')}
          aria-label={t('codex.newCard')}
          data-testid="codex-sjuzhet-create-card-fab"
        >
          <Plus className="h-6 w-6" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
