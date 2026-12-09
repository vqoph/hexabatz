import type { Node } from '@xyflow/react';
import type { CodexTagStackGroup } from '@/lib/codex/codex-auto-layout';

export const CODEX_TAG_GROUP_ID_PREFIX = 'codex-tag-group:';
export const CODEX_LAYER_GROUP_ID_PREFIX = 'codex-layer-group:';

export function codexTagGroupNodeId(tagKey: string): string {
  return `${CODEX_TAG_GROUP_ID_PREFIX}${tagKey}`;
}

export function codexLayerGroupNodeId(layerKey: string): string {
  return `${CODEX_LAYER_GROUP_ID_PREFIX}${layerKey}`;
}

export function isCodexTagGroupNodeId(id: string): boolean {
  return id.startsWith(CODEX_TAG_GROUP_ID_PREFIX);
}

/** Sum parent offsets for persisted card positions (groups are not stored on cards). */
export function absoluteFlowNodePosition(
  node: Pick<Node, 'id' | 'position' | 'parentId'>,
  nodeById: ReadonlyMap<string, Pick<Node, 'position' | 'parentId'>>,
): { x: number; y: number } {
  let { x, y } = node.position;
  let parentId = node.parentId;
  while (parentId) {
    const parent = nodeById.get(parentId);
    if (!parent) break;
    x += parent.position.x;
    y += parent.position.y;
    parentId = parent.parentId;
  }
  return { x, y };
}

export function stripCodexTagGroupNodes(nodes: readonly Node[]): Node[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  return nodes
    .filter((n) => n.type !== 'codexGroup')
    .map((node) => {
      if (!node.parentId) return node;
      const position = absoluteFlowNodePosition(node, nodeById);
      const { parentId: _p, extent: _e, ...rest } = node;
      return { ...rest, position };
    });
}

function codexTagGroupFlowNode(group: CodexTagStackGroup): Node {
  return {
    id: group.id,
    type: 'codexGroup',
    position: group.position,
    data: {
      label: group.label,
      labelKey: group.labelKey,
      width: group.width,
      height: group.height,
    },
    style: { width: group.width, height: group.height },
    draggable: false,
    selectable: false,
    focusable: false,
    zIndex: 0,
  };
}

/** Parent group nodes first, then post-its with relative positions from stored absolutes. */
export function mergeCodexCardNodesWithTagStacks(
  cardNodes: readonly Node[],
  groups: readonly CodexTagStackGroup[],
  options?: { isReadOnly?: boolean },
): Node[] {
  if (groups.length === 0) return [...cardNodes];

  const groupNodes = groups.map(codexTagGroupFlowNode);
  const groupByCardId = new Map<string, CodexTagStackGroup>();
  for (const group of groups) {
    for (const cardId of group.cardIds) {
      groupByCardId.set(cardId, group);
    }
  }

  const layoutCardNodes = cardNodes.map((node) => {
    const group = groupByCardId.get(node.id);
    if (!group) return { ...node, zIndex: 1 };
    const abs = node.position;
    return {
      ...node,
      parentId: group.id,
      extent: 'parent' as const,
      position: {
        x: abs.x - group.position.x,
        y: abs.y - group.position.y,
      },
      draggable: options?.isReadOnly === true ? false : node.draggable,
      zIndex: 1,
    };
  });

  return [...groupNodes, ...layoutCardNodes];
}
