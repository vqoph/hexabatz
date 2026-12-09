import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { CodexCanvasMode, CodexLayoutMenuStrategy } from '@/components/DocumentCodex/types';
import {
  DEFAULT_CODEX_TAG_GROUP_CRITERION,
  layoutByLayerStacks,
  layoutByRelations,
  layoutByTagStacks,
  layoutClassicGrid,
  type CodexTagGroupCriterion,
  type CodexTagStackGroup,
} from '@/lib/codex/codex-auto-layout';
import { stripCodexTagGroupNodes } from '@/lib/codex/codex-flow-groups';
import {
  CODEX_LAYOUT_BAND_GAP,
  CODEX_LAYOUT_CELL_H,
  CODEX_LAYOUT_CELL_W,
  CODEX_LAYOUT_GUTTER_X,
  CODEX_LAYOUT_GUTTER_Y,
} from '@/lib/codex/codex-organized-layout';
import {
  hasManualLayoutSnapshot,
  loadManualLayoutSnapshot,
  mergeManualLayoutRestore,
  saveManualLayoutSnapshot,
  type CodexPositionMap,
} from '@/lib/codex/codex-manual-layout-snapshot';
import type { Edge, Node } from '@xyflow/react';
import ELK from 'elkjs/lib/elk.bundled.js';
import type { CodexCard, CodexFile } from 'ts-shared';
import { positionsFromNodes } from './codex-flow-positions';

const elk = new ELK();

/** Late-bound React Flow seam — filled by the panel-flow composer after `useCodexFlowGraph`. */
export type CodexCanvasLayoutGraphSeam = {
  sortedCards: CodexCard[];
  nodes: Node[];
  edges: Edge[];
  setNodes: Dispatch<SetStateAction<Node[]>>;
};

type UseCodexCanvasLayoutParams = {
  documentId: string;
  applyCardPositions: (positions: CodexPositionMap) => void;
  mode: CodexCanvasMode;
  relations: CodexFile['relations'];
  graphSeamRef: RefObject<CodexCanvasLayoutGraphSeam>;
};

export function useCodexCanvasLayout({
  documentId,
  applyCardPositions,
  mode,
  relations,
  graphSeamRef,
}: UseCodexCanvasLayoutParams) {
  const [, bumpManualLayoutVersion] = useState(0);
  const [stackGroupLayout, setStackGroupLayout] = useState<{
    documentId: string;
    groups: CodexTagStackGroup[];
  } | null>(null);
  const [tagGroupCriterionState, setTagGroupCriterionState] = useState<{
    documentId: string;
    criterion: CodexTagGroupCriterion;
  } | null>(null);

  const stackGroups = useMemo(() => {
    if (!stackGroupLayout || stackGroupLayout.documentId !== documentId) return null;
    return stackGroupLayout.groups;
  }, [documentId, stackGroupLayout]);

  const canRestoreManualLayout = hasManualLayoutSnapshot(documentId);

  const tagGroupCriterion =
    tagGroupCriterionState?.documentId === documentId
      ? tagGroupCriterionState.criterion
      : DEFAULT_CODEX_TAG_GROUP_CRITERION;

  const commitManualSnapshot = useCallback(
    (positions: CodexPositionMap) => {
      saveManualLayoutSnapshot(documentId, positions);
      bumpManualLayoutVersion((version) => version + 1);
    },
    [documentId],
  );

  const clearStackGroupLayout = useCallback(() => {
    setStackGroupLayout(null);
  }, []);

  const applyPositionsToNodes = useCallback(
    (positions: CodexPositionMap) => {
      clearStackGroupLayout();
      applyCardPositions(positions);
    },
    [applyCardPositions, clearStackGroupLayout],
  );

  const applyStackGroupLayout = useCallback(
    (positions: CodexPositionMap, groups: CodexTagStackGroup[]) => {
      setStackGroupLayout({ documentId, groups });
      applyCardPositions(positions);
    },
    [applyCardPositions, documentId],
  );

  const runElkLayout = useCallback(async () => {
    clearStackGroupLayout();
    const { nodes, edges, setNodes } = graphSeamRef.current;
    const layoutNodes = stripCodexTagGroupNodes(nodes);
    const graph = {
      id: 'root',
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': 'DOWN',
        'elk.spacing.nodeNode': String(CODEX_LAYOUT_GUTTER_X),
        'elk.layered.spacing.nodeNodeBetweenLayers': String(
          CODEX_LAYOUT_GUTTER_Y + CODEX_LAYOUT_BAND_GAP / 2,
        ),
      },
      children: layoutNodes.map((n) => ({
        id: n.id,
        width: CODEX_LAYOUT_CELL_W,
        height: CODEX_LAYOUT_CELL_H,
      })),
      edges: edges.map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
    };
    const layout = await elk.layout(graph);
    const nextNodes = layoutNodes.map((node) => {
      const laid = layout.children?.find((c) => c.id === node.id);
      if (!laid || laid.x === undefined || laid.y === undefined) return node;
      return { ...node, position: { x: laid.x, y: laid.y } };
    });
    setNodes(nextNodes);
    applyCardPositions(positionsFromNodes(nextNodes));
  }, [applyCardPositions, clearStackGroupLayout, graphSeamRef]);

  const handleAutoLayout = useCallback(
    (strategy: CodexLayoutMenuStrategy, tagCriterion?: CodexTagGroupCriterion) => {
      if (mode === 'waterfall') return;

      const { sortedCards, nodes } = graphSeamRef.current;

      if (strategy === 'manual') {
        const snapshot = loadManualLayoutSnapshot(documentId);
        if (!snapshot) return;
        const current = positionsFromNodes(nodes);
        const positions = mergeManualLayoutRestore(
          snapshot,
          sortedCards.map((c) => c.id),
          current,
        );
        applyPositionsToNodes(positions);
        return;
      }

      if (strategy === 'classicGrid') {
        const positions = layoutClassicGrid(sortedCards);
        applyPositionsToNodes(positions);
        return;
      }

      if (strategy === 'byRelation') {
        clearStackGroupLayout();
        if (mode === 'mindmap') {
          void runElkLayout();
          return;
        }
        const positions = layoutByRelations(sortedCards, relations);
        applyPositionsToNodes(positions);
        return;
      }

      if (strategy === 'byTag') {
        const criterion = tagCriterion ?? tagGroupCriterion;
        if (tagCriterion) {
          setTagGroupCriterionState({ documentId, criterion: tagCriterion });
        }
        const { absolutePositions, groups } = layoutByTagStacks(sortedCards, criterion);
        applyStackGroupLayout(absolutePositions, groups);
        return;
      }

      if (strategy === 'byLayer') {
        const { absolutePositions, groups } = layoutByLayerStacks(sortedCards);
        applyStackGroupLayout(absolutePositions, groups);
        return;
      }
    },
    [
      applyStackGroupLayout,
      applyPositionsToNodes,
      clearStackGroupLayout,
      documentId,
      graphSeamRef,
      mode,
      relations,
      runElkLayout,
      tagGroupCriterion,
    ],
  );

  return {
    stackGroups,
    tagGroupCriterion,
    canRestoreManualLayout,
    commitManualSnapshot,
    handleAutoLayout,
  };
}
