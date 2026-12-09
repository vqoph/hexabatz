import { useCallback, useEffect, useMemo } from 'react';
import { codexPostItNodeDataFromCard } from '@/components/DocumentCodex/canvas/CodexPostItFlowNode';
import type { CodexCanvasMode } from '@/components/DocumentCodex/types';
import { createCodexCardId } from '@/lib/codex/codex-mappers';
import { collectDocumentCodexTags, type CodexTagStackGroup } from '@/lib/codex/codex-auto-layout';
import { mergeCodexCardNodesWithTagStacks } from '@/lib/codex/codex-flow-groups';
import { organizedGridPosition } from '@/lib/codex/codex-organized-layout';
import type { CodexPositionMap } from '@/lib/codex/codex-manual-layout-snapshot';
import {
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type OnNodeDrag,
} from '@xyflow/react';
import { documentOrderIds, filterCodexCardIds, hydrateCodexByIds, type CodexFile } from 'ts-shared';
import { positionsFromNodes } from './codex-flow-positions';

type UseCodexFlowGraphParams = {
  view: {
    codex: CodexFile;
    searchQuery: string;
    mode: CodexCanvasMode;
    isReadOnly: boolean;
    stackGroups: CodexTagStackGroup[] | null;
  };
  mutations: {
    deleteCard: (cardId: string) => void;
    upsertRelation: (relation: { id: string; sourceId: string; targetId: string }) => void;
    createCard: (options?: { position?: { x: number; y: number } }) => string | undefined;
    applyCardPositions: (positions: CodexPositionMap) => void;
  };
  commitManualSnapshot: (positions: CodexPositionMap) => void;
};

export function useCodexFlowGraph({
  view,
  mutations,
  commitManualSnapshot,
}: UseCodexFlowGraphParams) {
  const { codex, searchQuery, mode, isReadOnly, stackGroups } = view;
  const { deleteCard, upsertRelation, createCard: createCardBase, applyCardPositions } = mutations;

  const sortedCards = useMemo(
    () => hydrateCodexByIds(documentOrderIds(codex.cards), codex.cards),
    [codex.cards],
  );

  const documentTags = useMemo(() => collectDocumentCodexTags(sortedCards), [sortedCards]);

  const visibleCardIds = useMemo(() => {
    return new Set(filterCodexCardIds(sortedCards, searchQuery));
  }, [searchQuery, sortedCards]);

  const baseCardNodes: Node[] = useMemo(
    () =>
      sortedCards.map((card, index) => ({
        id: card.id,
        position: card.position ?? organizedGridPosition(index),
        data: {
          ...codexPostItNodeDataFromCard(card),
          ...(isReadOnly ? {} : { onDelete: () => deleteCard(card.id) }),
        },
        type: 'codexPostIt',
        draggable: !isReadOnly,
        hidden: !visibleCardIds.has(card.id),
      })),
    [deleteCard, isReadOnly, sortedCards, visibleCardIds],
  );

  const flowNodes: Node[] = useMemo(() => {
    if (!stackGroups?.length) return baseCardNodes;
    return mergeCodexCardNodesWithTagStacks(baseCardNodes, stackGroups, { isReadOnly });
  }, [baseCardNodes, isReadOnly, stackGroups]);

  const initialEdges: Edge[] = useMemo(
    () =>
      codex.relations.map((rel) => ({
        id: rel.id,
        source: rel.sourceId,
        target: rel.targetId,
        label: rel.label,
        animated: mode === 'mindmap',
      })),
    [codex.relations, mode],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(flowNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(flowNodes);
    setEdges(initialEdges);
  }, [flowNodes, initialEdges, setEdges, setNodes]);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (isReadOnly || !connection.source || !connection.target) return;
      const id = createCodexCardId();
      upsertRelation({
        id,
        sourceId: connection.source,
        targetId: connection.target,
      });
      setEdges((eds) => addEdge({ ...connection, id }, eds));
    },
    [isReadOnly, setEdges, upsertRelation],
  );

  const onNodeDragStop: OnNodeDrag = useCallback(
    (_event, _node, draggedNodes) => {
      const merged = new Map(nodes.map((n) => [n.id, n]));
      for (const dragged of draggedNodes) merged.set(dragged.id, dragged);
      const positions = positionsFromNodes([...merged.values()]);
      applyCardPositions(positions);
      commitManualSnapshot(positions);
    },
    [applyCardPositions, commitManualSnapshot, nodes],
  );

  const createCard = useCallback(
    (options?: { position?: { x: number; y: number }; commitManualLayout?: boolean }) => {
      const id = createCardBase(options?.position ? { position: options.position } : undefined);
      if (!id || !options?.commitManualLayout || !options.position) return;
      const positions: CodexPositionMap = {
        ...positionsFromNodes(nodes),
        [id]: options.position,
      };
      commitManualSnapshot(positions);
    },
    [commitManualSnapshot, createCardBase, nodes],
  );

  return {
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
  };
}
