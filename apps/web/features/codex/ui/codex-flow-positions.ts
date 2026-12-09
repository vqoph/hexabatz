import { absoluteFlowNodePosition } from '@/lib/codex/codex-flow-groups';
import type { CodexPositionMap } from '@/lib/codex/codex-manual-layout-snapshot';
import type { Node } from '@xyflow/react';

export function positionsFromNodes(nodes: Node[]): CodexPositionMap {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const positions: CodexPositionMap = {};
  for (const node of nodes) {
    if (node.type === 'codexGroup') continue;
    positions[node.id] = absoluteFlowNodePosition(node, nodeById);
  }
  return positions;
}
