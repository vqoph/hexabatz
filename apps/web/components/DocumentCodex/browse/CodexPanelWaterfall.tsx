import clsx from 'clsx';
import { Plus } from 'lucide-react';
import type { CodexCard } from 'ts-shared';
import { CodexCardPostItButton } from '@/components/DocumentCodex/post-it/CodexCardPostIt';
import { useTranslations } from '@/i18n/hooks';

type CodexPanelWaterfallProps = {
  cards: CodexCard[];
  expandedCardId: string | null;
  isReadOnly: boolean;
  isMobileViewport: boolean;
  onSelectCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onCreateCard: () => void;
};

export function CodexPanelWaterfall({
  cards,
  expandedCardId,
  isReadOnly,
  isMobileViewport,
  onSelectCard,
  onDeleteCard,
  onCreateCard,
}: CodexPanelWaterfallProps) {
  const t = useTranslations();
  const layout = isMobileViewport ? 'list' : 'grid';
  const canCreate = !isReadOnly;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col">
      <div
        className={`document-codex-panel__waterfall document-codex-column__scroll flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 ${
          canCreate ? 'pb-20' : ''
        }`}
        data-testid="codex-panel-waterfall"
        data-layout={layout}
      >
        {cards.length === 0 ? (
          <p className="text-xs text-text-secondary px-1">{t('codex.empty')}</p>
        ) : (
          <div
            className={clsx(
              'document-codex-panel__waterfall-grid',
              layout === 'grid' && 'codex-tile-grid',
            )}
            data-layout={layout}
          >
            {cards.map((card, index) => (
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
        )}
      </div>
      {canCreate ? (
        <button
          type="button"
          onClick={onCreateCard}
          className="absolute right-4 bottom-4 z-10 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-accent text-text-on-accent shadow-md transition-transform hover:bg-accent-hover hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          title={t('codex.newCard')}
          aria-label={t('codex.newCard')}
          data-testid="codex-create-card-fab"
        >
          <Plus className="h-6 w-6" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
