import { ArrowLeft } from 'lucide-react';
import type { CodexCard } from 'ts-shared';
import type { CodexBrowseMode, CodexCanvasMode } from '@/components/DocumentCodex/types';
import { CodexFabulaNarrationList } from '@/components/DocumentCodex/browse/CodexFabulaNarrationList';
import { CodexSjuzhetList } from '@/components/DocumentCodex/browse/CodexSjuzhetList';
import { CodexCardInlineEditor } from '@/components/DocumentCodex/post-it/CodexCardInlineEditor';
import {
  CodexPanelCanvas,
  type CodexPanelCanvasProps,
} from '@/components/DocumentCodex/canvas/CodexPanelCanvas';
import { CodexPanelWaterfall } from '@/components/DocumentCodex/browse/CodexPanelWaterfall';
import { ReactFlowProvider } from '@xyflow/react';
import { useTranslations } from '@/i18n/hooks';

type CodexPanelBodyProps = {
  documentId: string;
  isMobileViewport: boolean;
  isPanelExpanded: boolean;
  mode: CodexCanvasMode;
  browseMode: CodexBrowseMode;
  visibleSortedCards: CodexCard[];
  fabulaNarrationVisibleCards: CodexCard[];
  sjuzhetVisibleCards: CodexCard[];
  expandedCardId: string | null;
  selectedCard: CodexCard | null;
  editorMode: 'visual' | 'source';
  isReadOnly: boolean;
  cardCount: number;
  onUpdateCard: (cardId: string, patch: Partial<CodexCard>) => void;
  onCreateCards: (
    drafts: Array<{
      title?: string;
      body?: string;
      position?: { x: number; y: number };
    }>,
    options?: { expand?: boolean },
  ) => string[];
  onDeleteCard: (cardId: string) => void;
  onCloseCardEditor: () => void;
  onSelectCard: (cardId: string) => void;
  onCreateCard: () => void;
  onCreateFabulaNarrationCard: () => void;
  onCreateSjuzhetCard: () => void;
  onReorderFabulaNarration: (orderedMemberIds: string[]) => void;
  onAssignFabulaLayer: (cardId: string) => void;
  onAssignSjuzhetLayer: (cardId: string) => void;
  canvasProps: CodexPanelCanvasProps;
};

export function CodexPanelBody({
  documentId,
  isMobileViewport,
  isPanelExpanded,
  mode,
  browseMode,
  visibleSortedCards,
  fabulaNarrationVisibleCards,
  sjuzhetVisibleCards,
  expandedCardId,
  selectedCard,
  editorMode,
  isReadOnly,
  cardCount,
  onUpdateCard,
  onCreateCards,
  onDeleteCard,
  onCloseCardEditor,
  onSelectCard,
  onCreateCard,
  onCreateFabulaNarrationCard,
  onCreateSjuzhetCard,
  onReorderFabulaNarration,
  onAssignFabulaLayer,
  onAssignSjuzhetLayer,
  canvasProps,
}: CodexPanelBodyProps) {
  const t = useTranslations();

  const renderWaterfallBrowse = () => {
    if (browseMode === 'fabulaNarration') {
      return (
        <CodexFabulaNarrationList
          cards={fabulaNarrationVisibleCards}
          expandedCardId={expandedCardId}
          isReadOnly={isReadOnly}
          isMobileViewport={isMobileViewport}
          onSelectCard={onSelectCard}
          onDeleteCard={onDeleteCard}
          onReorderFabulaLayer={onReorderFabulaNarration}
          onAssignFabulaLayer={onAssignFabulaLayer}
          onCreateCard={onCreateFabulaNarrationCard}
        />
      );
    }
    if (browseMode === 'sjuzhet') {
      return (
        <CodexSjuzhetList
          cards={sjuzhetVisibleCards}
          expandedCardId={expandedCardId}
          isReadOnly={isReadOnly}
          isMobileViewport={isMobileViewport}
          onSelectCard={onSelectCard}
          onDeleteCard={onDeleteCard}
          onAssignSjuzhetLayer={onAssignSjuzhetLayer}
          onCreateCard={onCreateSjuzhetCard}
        />
      );
    }
    return (
      <CodexPanelWaterfall
        cards={visibleSortedCards}
        expandedCardId={expandedCardId}
        isReadOnly={isReadOnly}
        isMobileViewport={isMobileViewport}
        onSelectCard={onSelectCard}
        onDeleteCard={onDeleteCard}
        onCreateCard={onCreateCard}
      />
    );
  };

  const cardEditor = selectedCard ? (
    <CodexCardInlineEditor
      key={selectedCard.id}
      documentId={documentId}
      className={
        isMobileViewport
          ? 'flex flex-col min-h-0 bg-surface document-codex-panel__editor-region document-codex-panel__editor-mobile'
          : 'h-full w-full flex flex-col min-h-0 bg-surface document-codex-panel__editor-region'
      }
      card={selectedCard}
      isReadOnly={isReadOnly}
      editorMode={editorMode}
      cardCount={cardCount}
      onUpdate={(patch) => onUpdateCard(selectedCard.id, patch)}
      onCreateCards={onCreateCards}
      onDelete={() => onDeleteCard(selectedCard.id)}
      onClose={isPanelExpanded && !isMobileViewport ? onCloseCardEditor : undefined}
    />
  ) : null;

  if (selectedCard && isMobileViewport) {
    return (
      <div className="flex flex-col h-full min-h-0 overflow-hidden">
        <div className="shrink-0 px-3 py-2 border-b border-border-default">
          <button
            type="button"
            onClick={onCloseCardEditor}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-accent-text hover:text-accent-hover"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('codex.backToCards')}
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{cardEditor}</div>
      </div>
    );
  }

  if (selectedCard && !isPanelExpanded) {
    return (
      <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
        <div className="shrink-0 px-3 py-2 border-b border-border-default">
          <button
            type="button"
            onClick={onCloseCardEditor}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-accent-text hover:text-accent-hover"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('codex.backToCards')}
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{cardEditor}</div>
      </div>
    );
  }

  if (selectedCard && isPanelExpanded) {
    const browsePane =
      mode === 'waterfall' ? (
        renderWaterfallBrowse()
      ) : (
        <ReactFlowProvider>
          <CodexPanelCanvas {...canvasProps} />
        </ReactFlowProvider>
      );

    return (
      <div className="document-codex-panel__body h-full min-h-0">
        <div className="document-codex-panel__expanded-layout">
          <div className="min-h-0 min-w-0 overflow-hidden">{browsePane}</div>
          {cardEditor}
        </div>
      </div>
    );
  }

  if (mode === 'waterfall') {
    return <div className="flex flex-col h-full min-h-0 min-w-0">{renderWaterfallBrowse()}</div>;
  }

  return (
    <div className="h-full min-h-0 min-w-0 flex flex-col">
      <ReactFlowProvider>
        <CodexPanelCanvas {...canvasProps} />
      </ReactFlowProvider>
    </div>
  );
}
