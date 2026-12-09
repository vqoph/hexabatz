import { useCallback, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';
import { GripVertical, Plus } from 'lucide-react';
import type { CodexCard } from 'ts-shared';
import { partitionFabulaNarrationMembers } from 'ts-shared';
import { CodexCardPostItButton } from '@/components/DocumentCodex/post-it/CodexCardPostIt';
import { useTranslations } from '@/i18n/hooks';

type SortableFabulaCardProps = {
  card: CodexCard;
  index: number;
  isReadOnly: boolean;
  isDropTarget: boolean;
  expandedCardId: string | null;
  reorderLabel: string;
  onSelectCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
};

function SortableFabulaCard({
  card,
  index,
  isReadOnly,
  isDropTarget,
  expandedCardId,
  reorderLabel,
  onSelectCard,
  onDeleteCard,
}: SortableFabulaCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: isReadOnly,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        // Translate only — full Transform can include scale and shrink/stack grid items.
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={clsx(
        'codex-fabula-sortable relative min-w-0',
        isDragging && 'codex-fabula-sortable--dragging',
        isDropTarget && !isDragging && 'codex-fabula-sortable--drop-target',
      )}
      data-testid={`codex-fabula-sortable-${card.id}`}
    >
      {!isReadOnly ? (
        <button
          type="button"
          className="codex-fabula-grip absolute left-1 top-1 z-10 cursor-grab active:cursor-grabbing"
          aria-label={reorderLabel}
          data-testid={`codex-fabula-grip-${card.id}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
      <CodexCardPostItButton
        card={card}
        selected={expandedCardId === card.id}
        tiltVariant={index % 2 === 0 ? 'a' : 'b'}
        onSelect={() => onSelectCard(card.id)}
        onDelete={isReadOnly ? undefined : () => onDeleteCard(card.id)}
        showLayerSticker={false}
      />
    </div>
  );
}

export type CodexFabulaNarrationListProps = {
  cards: CodexCard[];
  expandedCardId: string | null;
  isReadOnly: boolean;
  isMobileViewport: boolean;
  onSelectCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onReorderFabulaLayer: (orderedFabulaLayerIds: string[]) => void;
  onAssignFabulaLayer: (cardId: string) => void;
  onCreateCard: () => void;
};

export function CodexFabulaNarrationList({
  cards,
  expandedCardId,
  isReadOnly,
  isMobileViewport,
  onSelectCard,
  onDeleteCard,
  onReorderFabulaLayer,
  onAssignFabulaLayer,
  onCreateCard,
}: CodexFabulaNarrationListProps) {
  const t = useTranslations();
  const { fabulaLayer, unsetLayer } = useMemo(
    () => partitionFabulaNarrationMembers(cards),
    [cards],
  );
  const fabulaIds = useMemo(() => fabulaLayer.map((c) => c.id), [fabulaLayer]);
  const layout = isMobileViewport ? 'list' : 'grid';
  const sortingStrategy = isMobileViewport ? verticalListSortingStrategy : rectSortingStrategy;

  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [overId, setOverId] = useState<UniqueIdentifier | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const clearDragState = useCallback(() => {
    setActiveId(null);
    setOverId(null);
  }, []);

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      if (isReadOnly) return;
      setActiveId(event.active.id);
      setOverId(event.active.id);
    },
    [isReadOnly],
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      if (isReadOnly) return;
      setOverId(event.over?.id ?? null);
    },
    [isReadOnly],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      clearDragState();
      if (isReadOnly || !over || active.id === over.id) return;

      const oldIndex = fabulaIds.indexOf(String(active.id));
      const newIndex = fabulaIds.indexOf(String(over.id));
      if (oldIndex < 0 || newIndex < 0) return;

      onReorderFabulaLayer(arrayMove(fabulaIds, oldIndex, newIndex));
    },
    [clearDragState, fabulaIds, isReadOnly, onReorderFabulaLayer],
  );

  const canCreate = !isReadOnly;
  const isEmpty = fabulaLayer.length === 0 && unsetLayer.length === 0;
  const reorderLabel = t('codex.fabulaNarrationReorder');

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col">
      <p className="shrink-0 px-3 pt-2 text-[11px] leading-snug text-text-secondary">
        {t('codex.fabulaNarrationHint')}
      </p>
      <div
        className={`document-codex-panel__waterfall document-codex-column__scroll flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 ${
          canCreate ? 'pb-20' : ''
        }`}
        data-testid="codex-fabula-narration-list"
      >
        {isEmpty ? (
          <p className="text-xs text-text-secondary px-1 pt-2">{t('codex.fabulaNarrationEmpty')}</p>
        ) : (
          <div className="flex flex-col gap-4 pt-1">
            {fabulaLayer.length > 0 ? (
              <section aria-label={t('codex.fabulaNarrationFabulaSection')}>
                <DndContext
                  sensors={isReadOnly ? [] : sensors}
                  collisionDetection={closestCenter}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDragCancel={clearDragState}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext items={fabulaIds} strategy={sortingStrategy}>
                    <div
                      className={clsx(
                        'document-codex-panel__waterfall-grid',
                        layout === 'grid' && 'codex-tile-grid',
                      )}
                      data-layout={layout}
                    >
                      {fabulaLayer.map((card, index) => (
                        <SortableFabulaCard
                          key={card.id}
                          card={card}
                          index={index}
                          isReadOnly={isReadOnly}
                          isDropTarget={
                            overId === card.id && activeId !== null && activeId !== card.id
                          }
                          expandedCardId={expandedCardId}
                          reorderLabel={reorderLabel}
                          onSelectCard={onSelectCard}
                          onDeleteCard={onDeleteCard}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </section>
            ) : null}

            {unsetLayer.length > 0 ? (
              <section aria-label={t('codex.fabulaNarrationUnsetSection')}>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary px-1 mb-2">
                  {t('codex.fabulaNarrationUnsetSection')}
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
                        showLayerSticker={false}
                      />
                      {!isReadOnly ? (
                        <button
                          type="button"
                          onClick={() => onAssignFabulaLayer(card.id)}
                          className="self-start rounded px-1.5 py-0.5 text-[11px] text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                          data-testid={`codex-fabula-assign-layer-${card.id}`}
                        >
                          {t('codex.fabulaNarrationAssignLayer')}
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
          data-testid="codex-fabula-create-card-fab"
        >
          <Plus className="h-6 w-6" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
