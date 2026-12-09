import { useState } from 'react';
import type { CodexCard } from 'ts-shared';
import { CodexPanelBody } from '@/components/DocumentCodex/panel/CodexPanelBody';
import type { CodexBrowseMode, CodexCanvasMode } from '@/components/DocumentCodex/types';
import { CodexPanelHeader } from '@/components/DocumentCodex/panel/CodexPanelHeader';
import { newCodexCardGridPosition } from '@/components/DocumentCodex/panel/newCodexCardGridPosition';
import { CodexRelationEditorPopover } from '@/components/DocumentCodex/panel/CodexRelationEditorPopover';
import type { CodexDocumentTag, CodexTagGroupCriterion } from '@/lib/codex/codex-auto-layout';
import type { CodexLayoutMenuStrategy } from '@/components/DocumentCodex/types';
import type {
  Connection,
  Edge,
  Node,
  OnEdgesChange,
  OnNodesChange,
  OnNodeDrag,
} from '@xyflow/react';
import type { DocumentCodexPanelCodexActions } from '@/lib/codex/document-codex-public-api';
import './panel/document-codex-panel.css';
import './post-it/codex-post-it.css';

export type { DocumentCodexPanelCodexActions };

export type DocumentCodexPanelFlow = {
  mode: CodexCanvasMode;
  setCanvasMode: (next: CodexCanvasMode) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  relationEditorAnchor: { x: number; y: number } | null;
  selectRelation: (relationId: string | null, anchor?: { x: number; y: number }) => void;
  activeSelectedRelationId: string | null;
  selectedCard: CodexCard | null;
  selectedRelation: { id: string; sourceId: string; targetId: string; label?: string } | null;
  sortedCards: CodexCard[];
  visibleSortedCards: CodexCard[];
  fabulaNarrationVisibleCards: CodexCard[];
  sjuzhetVisibleCards: CodexCard[];
  expandedCardId: string | null;
  nodes: Node[];
  edges: Edge[];
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: (connection: Connection) => void;
  onNodeDragStop: OnNodeDrag;
  handleAutoLayout: (
    strategy: CodexLayoutMenuStrategy,
    tagCriterion?: CodexTagGroupCriterion,
  ) => void;
  canRestoreManualLayout: boolean;
  documentTags: CodexDocumentTag[];
  tagGroupCriterion: CodexTagGroupCriterion;
  selectCard: (cardId: string | null) => void;
  isReadOnly: boolean;
  createCard: (options?: {
    position?: { x: number; y: number };
    commitManualLayout?: boolean;
  }) => void;
  upsertRelation: (relation: {
    id: string;
    sourceId: string;
    targetId: string;
    label?: string;
  }) => void;
  deleteRelation: (relationId: string) => void;
  setExpandedCardId: (cardId: string | null) => void;
};

export type DocumentCodexPanelProps = {
  isPanelExpanded: boolean;
  forceExpanded?: boolean;
  isMobileViewport: boolean;
  documentId: string;
  isDocumentReadOnly: boolean;
  codexContext: DocumentCodexPanelCodexActions;
  flow: DocumentCodexPanelFlow;
};

export function DocumentCodexPanel({
  isPanelExpanded,
  forceExpanded = false,
  isMobileViewport,
  documentId,
  isDocumentReadOnly,
  codexContext,
  flow,
}: DocumentCodexPanelProps) {
  const {
    openFullspace,
    closeFullspace,
    updateCard,
    createCards,
    deleteCard,
    reorderFabulaNarration,
    createFabulaNarrationCard,
    createSjuzhetCard,
    setCodexOpen,
    codexSaveStatus,
    hasUnsavedCodexChanges,
    saveCodexNow,
  } = codexContext;

  const [editorMode] = useState<'visual' | 'source'>('visual');
  const [browseMode, setBrowseMode] = useState<CodexBrowseMode>('all');

  const showBrowseModeToggle = isMobileViewport || flow.mode === 'waterfall';
  const effectiveBrowseMode = showBrowseModeToggle ? browseMode : 'all';

  const togglePanelSize = () => {
    if (isPanelExpanded) {
      closeFullspace();
    } else {
      openFullspace();
    }
  };

  const relationPopover =
    flow.mode === 'mindmap' && flow.selectedRelation && flow.relationEditorAnchor
      ? flow.selectedRelation
      : null;

  const showMiniMap = !isMobileViewport;

  return (
    <aside
      className="document-codex-panel relative scroll-chain-none flex flex-col h-full min-h-0 w-full min-w-0 bg-surface"
      data-testid="document-codex-column"
      data-canvas-mode={flow.mode}
      data-panel-expanded={isPanelExpanded ? 'true' : 'false'}
      data-mobile-codex={isMobileViewport ? 'true' : 'false'}
    >
      <CodexPanelHeader
        mode={flow.mode}
        onSetMode={flow.setCanvasMode}
        searchQuery={flow.searchQuery}
        onSearchQueryChange={flow.setSearchQuery}
        isReadOnly={flow.isReadOnly}
        isEditingCard={flow.selectedCard !== null}
        isPanelExpanded={isPanelExpanded}
        forceExpanded={forceExpanded}
        isMobileViewport={isMobileViewport}
        codexSaveStatus={codexSaveStatus}
        hasUnsavedCodexChanges={hasUnsavedCodexChanges}
        onSaveCodex={saveCodexNow}
        isSaveInteractionEnabled={!isDocumentReadOnly}
        onAutoLayout={flow.handleAutoLayout}
        canRestoreManualLayout={flow.canRestoreManualLayout}
        documentTags={flow.documentTags}
        tagGroupCriterion={flow.tagGroupCriterion}
        onTogglePanelSize={togglePanelSize}
        onClosePanel={() => setCodexOpen(false)}
        browseMode={effectiveBrowseMode}
        onBrowseModeChange={setBrowseMode}
        showBrowseModeToggle={showBrowseModeToggle}
      />
      <div className="flex-1 min-h-0 min-w-0 flex flex-col">
        <CodexPanelBody
          documentId={documentId}
          isMobileViewport={isMobileViewport}
          isPanelExpanded={isPanelExpanded}
          mode={flow.mode}
          browseMode={effectiveBrowseMode}
          visibleSortedCards={flow.visibleSortedCards}
          fabulaNarrationVisibleCards={flow.fabulaNarrationVisibleCards}
          sjuzhetVisibleCards={flow.sjuzhetVisibleCards}
          expandedCardId={flow.expandedCardId}
          selectedCard={flow.selectedCard}
          editorMode={editorMode}
          isReadOnly={flow.isReadOnly}
          cardCount={flow.sortedCards.length}
          onUpdateCard={updateCard}
          onCreateCards={createCards}
          onDeleteCard={(cardId) => {
            deleteCard(cardId);
            flow.setExpandedCardId(null);
          }}
          onCloseCardEditor={() => flow.setExpandedCardId(null)}
          onSelectCard={(cardId) => flow.selectCard(cardId)}
          onCreateCard={() =>
            flow.createCard({ position: newCodexCardGridPosition(flow.sortedCards.length) })
          }
          onCreateFabulaNarrationCard={() => {
            createFabulaNarrationCard();
          }}
          onCreateSjuzhetCard={() => {
            createSjuzhetCard();
          }}
          onReorderFabulaNarration={reorderFabulaNarration}
          onAssignFabulaLayer={(cardId) => updateCard(cardId, { layer: 'fabula' })}
          onAssignSjuzhetLayer={(cardId) => updateCard(cardId, { layer: 'sjuzhet' })}
          canvasProps={{
            mode: flow.mode,
            nodes: flow.nodes,
            edges: flow.edges,
            isReadOnly: flow.isReadOnly,
            onNodesChange: flow.onNodesChange,
            onEdgesChange: flow.onEdgesChange,
            onConnect: flow.onConnect,
            onNodeDragStop: flow.onNodeDragStop,
            onSelectCard: flow.selectCard,
            onSelectRelation: flow.selectRelation,
            selectedRelationId: flow.activeSelectedRelationId,
            createCard: flow.createCard,
            cardCount: flow.sortedCards.length,
            showMiniMap,
            showControls: false,
          }}
        />
      </div>
      {relationPopover && flow.relationEditorAnchor ? (
        <CodexRelationEditorPopover
          key={relationPopover.id}
          anchor={flow.relationEditorAnchor}
          relation={relationPopover}
          isReadOnly={flow.isReadOnly}
          onSaveLabel={(label) => {
            const trimmed = label.trim();
            flow.upsertRelation({
              ...relationPopover,
              label: trimmed.length > 0 ? trimmed : undefined,
            });
          }}
          onDelete={() => flow.deleteRelation(relationPopover.id)}
          onDismiss={() => flow.selectRelation(null)}
        />
      ) : null}
    </aside>
  );
}
