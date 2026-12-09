import { useCallback, useMemo, useRef, type MouseEvent as ReactMouseEvent } from 'react';
import { Plus } from 'lucide-react';
import { CodexPostItFlowNode } from '@/components/DocumentCodex/canvas/CodexPostItFlowNode';
import { CodexGroupFlowNode } from '@/components/DocumentCodex/canvas/CodexGroupFlowNode';
import type { CodexCanvasMode } from '@/components/DocumentCodex/types';
import { newCodexCardGridPosition } from '@/components/DocumentCodex/panel/newCodexCardGridPosition';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useTranslations } from '@/i18n/hooks';

const codexFlowNodeTypes = { codexPostIt: CodexPostItFlowNode, codexGroup: CodexGroupFlowNode };

export type CodexPanelCanvasProps = {
  mode: CodexCanvasMode;
  nodes: Node[];
  edges: Edge[];
  isReadOnly: boolean;
  onNodesChange: ReturnType<typeof useNodesState>[2];
  onEdgesChange: ReturnType<typeof useEdgesState>[2];
  onConnect: (connection: Connection) => void;
  onNodeDragStop: OnNodeDrag;
  onSelectCard: (cardId: string | null) => void;
  onSelectRelation: (relationId: string | null, anchor?: { x: number; y: number }) => void;
  selectedRelationId: string | null;
  createCard: (options?: {
    position?: { x: number; y: number };
    commitManualLayout?: boolean;
  }) => void;
  cardCount: number;
  showMiniMap?: boolean;
  showControls?: boolean;
};

export function CodexPanelCanvas({
  mode,
  nodes,
  edges,
  isReadOnly,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeDragStop,
  onSelectCard,
  onSelectRelation,
  selectedRelationId,
  createCard,
  cardCount,
  showMiniMap = true,
  showControls = false,
}: CodexPanelCanvasProps) {
  const t = useTranslations();
  const { screenToFlowPosition } = useReactFlow();
  const lastPaneClickRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const displayEdges = useMemo(
    () =>
      edges.map((edge) => ({
        ...edge,
        selected: edge.id === selectedRelationId,
      })),
    [edges, selectedRelationId],
  );

  const handlePaneClick = useCallback(
    (event: ReactMouseEvent) => {
      onSelectCard(null);
      onSelectRelation(null);
      if (isReadOnly) return;
      const now = Date.now();
      const last = lastPaneClickRef.current;
      if (
        last &&
        now - last.time < 400 &&
        Math.abs(event.clientX - last.x) < 12 &&
        Math.abs(event.clientY - last.y) < 12
      ) {
        lastPaneClickRef.current = null;
        const position = screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        createCard({ position, commitManualLayout: true });
        return;
      }
      lastPaneClickRef.current = { time: now, x: event.clientX, y: event.clientY };
    },
    [createCard, isReadOnly, onSelectCard, onSelectRelation, screenToFlowPosition],
  );

  const visibleEdges = mode === 'mindmap' ? displayEdges : [];

  return (
    <div className="relative h-full min-h-0 document-codex-panel__canvas-region">
      <ReactFlow
        nodes={nodes}
        edges={visibleEdges}
        nodeTypes={codexFlowNodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStop={onNodeDragStop}
        fitView
        nodesConnectable={!isReadOnly && mode === 'mindmap'}
        nodesDraggable={!isReadOnly}
        onNodeClick={(_, node) => {
          if (node.type === 'codexGroup') return;
          onSelectRelation(null);
          onSelectCard(node.id);
        }}
        onEdgeClick={(event, edge) => {
          onSelectCard(null);
          onSelectRelation(edge.id, { x: event.clientX, y: event.clientY });
        }}
        onPaneClick={handlePaneClick}
      >
        <Background />
        {showMiniMap ? <MiniMap className="document-codex-panel__minimap" /> : null}
        {showControls ? <Controls className="document-codex-panel__controls" /> : null}
      </ReactFlow>
      {!isReadOnly && cardCount === 0 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <p className="text-sm text-text-secondary text-center max-w-xs">
            {t('codex.canvasEmptyHint')}
          </p>
        </div>
      ) : null}
      {!isReadOnly ? (
        <button
          type="button"
          onClick={() => createCard({ position: newCodexCardGridPosition(cardCount) })}
          className={`absolute right-4 z-10 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-accent text-text-on-accent shadow-md transition-transform hover:bg-accent-hover hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
            showMiniMap ? 'bottom-44' : 'bottom-4'
          }`}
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
