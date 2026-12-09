import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CodexCanvasMode } from '@/components/DocumentCodex/types';
import { useDocumentCodexContext } from '@/features/codex/context/codex';
import { useDocumentIdentity } from '@/features/document-editor/context/session';
import { fabulaNarrationViewCards, sjuzhetViewCards } from 'ts-shared';
import { useCodexCanvasLayout, type CodexCanvasLayoutGraphSeam } from './useCodexCanvasLayout';
import { useCodexFlowGraph } from './useCodexFlowGraph';

type UseCodexPanelFlowOptions = {
  isPanelExpanded: boolean;
  forceExpanded: boolean;
  isMobileViewport: boolean;
};

export function useCodexPanelFlow({
  isPanelExpanded,
  forceExpanded,
  isMobileViewport,
}: UseCodexPanelFlowOptions) {
  const { documentId, isReadOnly } = useDocumentIdentity();
  const {
    codex,
    closeFullspace,
    applyCardPositions,
    upsertRelation,
    deleteRelation,
    deleteCard,
    createCard: createCardBase,
    expandedCardId,
    setExpandedCardId,
  } = useDocumentCodexContext();

  const [requestedMode, setRequestedMode] = useState<CodexCanvasMode>('waterfall');
  // Mobile always uses waterfall; desktop honors the user's requested mode (incl. waterfall).
  const mode: CodexCanvasMode = isMobileViewport ? 'waterfall' : requestedMode;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRelationId, setSelectedRelationId] = useState<string | null>(null);
  const [relationEditorAnchor, setRelationEditorAnchor] = useState<{ x: number; y: number } | null>(
    null,
  );

  const graphSeamRef = useRef<CodexCanvasLayoutGraphSeam>({
    sortedCards: [],
    nodes: [],
    edges: [],
    setNodes: () => {},
  });

  const selectRelation = useCallback(
    (relationId: string | null, anchor?: { x: number; y: number }) => {
      setSelectedRelationId(relationId);
      setRelationEditorAnchor(relationId && anchor ? anchor : null);
    },
    [],
  );

  const setCanvasMode = useCallback(
    (next: CodexCanvasMode) => {
      setRequestedMode(next);
      if (next !== 'mindmap') {
        selectRelation(null);
      }
    },
    [selectRelation],
  );

  const activeSelectedRelationId = useMemo(() => {
    if (!selectedRelationId) return null;
    return codex.relations.some((r) => r.id === selectedRelationId) ? selectedRelationId : null;
  }, [codex.relations, selectedRelationId]);

  const selectedCard = useMemo(
    () => codex.cards.find((c) => c.id === expandedCardId) ?? null,
    [codex.cards, expandedCardId],
  );

  const selectedRelation = useMemo(
    () => codex.relations.find((r) => r.id === activeSelectedRelationId) ?? null,
    [codex.relations, activeSelectedRelationId],
  );

  const {
    stackGroups,
    tagGroupCriterion,
    canRestoreManualLayout,
    commitManualSnapshot,
    handleAutoLayout,
  } = useCodexCanvasLayout({
    documentId,
    applyCardPositions,
    mode,
    relations: codex.relations,
    graphSeamRef,
  });

  const {
    sortedCards,
    documentTags,
    visibleCardIds,
    nodes,
    setNodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onNodeDragStop,
    createCard,
  } = useCodexFlowGraph({
    view: { codex, searchQuery, mode, isReadOnly, stackGroups },
    mutations: {
      deleteCard,
      upsertRelation,
      createCard: createCardBase,
      applyCardPositions,
    },
    commitManualSnapshot,
  });

  useEffect(() => {
    graphSeamRef.current = { sortedCards, nodes, edges, setNodes };
  }, [sortedCards, nodes, edges, setNodes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (activeSelectedRelationId) {
        selectRelation(null);
        return;
      }
      if (expandedCardId) {
        setExpandedCardId(null);
        return;
      }
      if (isPanelExpanded && !forceExpanded) {
        closeFullspace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeSelectedRelationId,
    closeFullspace,
    expandedCardId,
    forceExpanded,
    isPanelExpanded,
    selectRelation,
    setExpandedCardId,
  ]);

  const visibleSortedCards = useMemo(
    () => sortedCards.filter((card) => visibleCardIds.has(card.id)),
    [sortedCards, visibleCardIds],
  );

  const fabulaNarrationVisibleCards = useMemo(() => {
    const members = fabulaNarrationViewCards(sortedCards).filter((card) =>
      visibleCardIds.has(card.id),
    );
    return members;
  }, [sortedCards, visibleCardIds]);

  const sjuzhetVisibleCards = useMemo(() => {
    return sjuzhetViewCards(sortedCards).filter((card) => visibleCardIds.has(card.id));
  }, [sortedCards, visibleCardIds]);

  const selectCard = useCallback(
    (cardId: string | null) => {
      selectRelation(null);
      setExpandedCardId(cardId);
    },
    [selectRelation, setExpandedCardId],
  );

  return {
    mode,
    setCanvasMode,
    searchQuery,
    setSearchQuery,
    relationEditorAnchor,
    selectRelation,
    activeSelectedRelationId,
    selectedCard,
    selectedRelation,
    sortedCards,
    visibleSortedCards,
    fabulaNarrationVisibleCards,
    sjuzhetVisibleCards,
    expandedCardId,
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onNodeDragStop,
    handleAutoLayout,
    canRestoreManualLayout,
    documentTags,
    tagGroupCriterion,
    selectCard,
    isReadOnly,
    createCard,
    upsertRelation,
    deleteRelation,
    setExpandedCardId,
  };
}
