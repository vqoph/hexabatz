import type { CodexCard, CodexLayer, CodexRelation } from 'ts-shared';
import { codexIdRankTable, documentOrderIds, fabulaViewIds, tagKey } from 'ts-shared';
import {
  CODEX_LAYOUT_BAND_GAP,
  CODEX_LAYOUT_CELL_H,
  CODEX_LAYOUT_CELL_W,
  CODEX_LAYOUT_COLS,
  CODEX_LAYOUT_ORIGIN_X,
  CODEX_LAYOUT_ORIGIN_Y,
  CODEX_LAYOUT_SCATTER_MAX,
  CODEX_LAYOUT_STACK_GAP_X,
  CODEX_LAYOUT_STACK_GAP_Y,
  CODEX_POST_IT_H,
  CODEX_POST_IT_W,
  CODEX_TAG_GROUP_HEADER_H,
  CODEX_TAG_GROUP_PADDING,
  CODEX_TAG_STACK_ROW_MAX_W,
  groupStackColumnCount,
  packIdsInGrid,
  type CodexLayoutPosition,
} from '@/lib/codex/codex-organized-layout';
import { codexLayerGroupNodeId, codexTagGroupNodeId } from '@/lib/codex/codex-flow-groups';

export type CodexAutoLayoutStrategy = 'classicGrid' | 'byTag' | 'byLayer' | 'byRelation';

export const DEFAULT_CODEX_AUTO_LAYOUT_STRATEGY: CodexAutoLayoutStrategy = 'classicGrid';

const LAYER_UNSET_BUCKET = 'unset';

const LAYER_STACK_LABEL_KEYS: Record<string, string> = {
  fabula: 'codex.layerFabula',
  sjuzhet: 'codex.layerSjuzhet',
  [LAYER_UNSET_BUCKET]: 'codex.layerUnset',
};

type LayoutCard = Pick<CodexCard, 'id' | 'createdAt' | 'order' | 'layer' | 'tags' | 'fabulaOrder'>;

function layerRank(layer: CodexLayer | undefined): number {
  if (layer === 'fabula') return 0;
  if (layer === 'sjuzhet') return 1;
  return 2;
}

/** Chronological primary; layer as secondary key within the same time. */
export function compareCodexCardsForLayout(a: LayoutCard, b: LayoutCard): number {
  const byTime = a.createdAt.localeCompare(b.createdAt);
  if (byTime !== 0) return byTime;
  const byOrder = (a.order ?? 0) - (b.order ?? 0);
  if (byOrder !== 0) return byOrder;
  return layerRank(a.layer) - layerRank(b.layer);
}

export function layoutChronological(
  cards: readonly LayoutCard[],
): Record<string, CodexLayoutPosition> {
  const sorted = [...cards].sort(compareCodexCardsForLayout);
  return packIdsInGrid(sorted.map((c) => c.id));
}

/** Document order via core id ranks (`order`, then `createdAt`, then `id`). */
export function layoutClassicGrid(
  cards: readonly LayoutCard[],
): Record<string, CodexLayoutPosition> {
  const ranks = codexIdRankTable(documentOrderIds(cards));
  const sorted = [...cards].sort(compareByCodexIdRanks(ranks));
  return packIdsInGrid(sorted.map((c) => c.id));
}

const UNTAGGED_BUCKET = '';
const WITHOUT_TAG_BUCKET = '__without_tag__';
const WITHOUT_TAG_LABEL_KEY = 'codex.withoutTagStack';

export type CodexTagGroupCriterion =
  { mode: 'primary' } | { mode: 'tag'; tagKey: string; label: string };

export type CodexDocumentTag = { key: string; label: string };

export const DEFAULT_CODEX_TAG_GROUP_CRITERION: CodexTagGroupCriterion = { mode: 'primary' };

function primaryTagKey(card: LayoutCard): string {
  const first = card.tags?.[0];
  if (!first?.trim()) return UNTAGGED_BUCKET;
  return tagKey(first);
}

function primaryTagLabel(card: LayoutCard): string {
  const first = card.tags?.[0]?.trim();
  return first ?? '';
}

function tagMembershipKey(raw: string): string {
  const trimmed = raw.trim();
  return trimmed ? tagKey(trimmed) : UNTAGGED_BUCKET;
}

function cardHasTagKey(card: LayoutCard, chosenKey: string): boolean {
  for (const raw of card.tags ?? []) {
    if (tagMembershipKey(raw) === chosenKey) return true;
  }
  return false;
}

/** Unique tags across cards (first-seen label, sorted by label). */
export function collectDocumentCodexTags(
  cards: readonly Pick<CodexCard, 'tags'>[],
): CodexDocumentTag[] {
  const byKey = new Map<string, string>();
  for (const card of cards) {
    for (const raw of card.tags ?? []) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = tagKey(trimmed);
      if (!byKey.has(key)) byKey.set(key, trimmed);
    }
  }
  return [...byKey.entries()]
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

/** Each card appears once, in the stack for its primary tag (`tags[0]`). */
function assignCardsToPrimaryTagStacks(cards: readonly LayoutCard[]): Map<string, LayoutCard[]> {
  const buckets = new Map<string, LayoutCard[]>();
  for (const card of cards) {
    const key = primaryTagKey(card);
    const list = buckets.get(key);
    if (list) list.push(card);
    else buckets.set(key, [card]);
  }
  return buckets;
}

/** Each card appears once: chosen-tag membership, else “without this tag”. */
function assignCardsToChosenTagStacks(
  cards: readonly LayoutCard[],
  chosenKey: string,
): Map<string, LayoutCard[]> {
  const buckets = new Map<string, LayoutCard[]>();
  for (const card of cards) {
    const key = cardHasTagKey(card, chosenKey) ? chosenKey : WITHOUT_TAG_BUCKET;
    const list = buckets.get(key);
    if (list) list.push(card);
    else buckets.set(key, [card]);
  }
  return buckets;
}

export type CodexTagStackGroup = {
  id: string;
  tagKey: string;
  label: string;
  /** When set, the group header uses this i18n key instead of `label`. */
  labelKey?: string;
  position: CodexLayoutPosition;
  width: number;
  height: number;
  cardIds: readonly string[];
  childPositions: Record<string, CodexLayoutPosition>;
};

export type CodexTagLayoutResult = {
  absolutePositions: Record<string, CodexLayoutPosition>;
  groups: CodexTagStackGroup[];
};

type StackBounds = {
  id: string;
  tagKey: string;
  label: string;
  labelKey?: string;
  cardIds: string[];
  width: number;
  height: number;
  childPositions: Record<string, CodexLayoutPosition>;
};

function buildGroupBoardBounds(
  id: string,
  stackKey: string,
  label: string,
  group: readonly LayoutCard[],
  labelKey?: string,
  sortCompare: (a: LayoutCard, b: LayoutCard) => number = compareCodexCardsForLayout,
): StackBounds {
  const sorted = [...group].sort(sortCompare);
  const cols = groupStackColumnCount(sorted.length);
  const innerOriginX = CODEX_TAG_GROUP_PADDING;
  const innerOriginY = CODEX_TAG_GROUP_PADDING + CODEX_TAG_GROUP_HEADER_H;
  const childPositions = packIdsInGrid(
    sorted.map((c) => c.id),
    {
      cols,
      originX: innerOriginX,
      originY: innerOriginY,
      scatter: true,
    },
  );
  const rows = Math.max(1, Math.ceil(sorted.length / cols));
  // Room for brick stagger + scatter on the trailing edge.
  const gridW = cols * CODEX_LAYOUT_CELL_W + CODEX_LAYOUT_SCATTER_MAX;
  const gridH = rows * CODEX_LAYOUT_CELL_H + CODEX_LAYOUT_SCATTER_MAX;
  const width = CODEX_TAG_GROUP_PADDING * 2 + gridW;
  const height = CODEX_TAG_GROUP_PADDING * 2 + CODEX_TAG_GROUP_HEADER_H + gridH;

  return {
    id,
    tagKey: stackKey,
    label,
    labelKey,
    cardIds: sorted.map((c) => c.id),
    width,
    height,
    childPositions,
  };
}

function layerStackKey(card: LayoutCard): string {
  if (card.layer === 'fabula' || card.layer === 'sjuzhet') return card.layer;
  return LAYER_UNSET_BUCKET;
}

function assignCardsToLayerStacks(cards: readonly LayoutCard[]): Map<string, LayoutCard[]> {
  const buckets = new Map<string, LayoutCard[]>();
  for (const card of cards) {
    const key = layerStackKey(card);
    const list = buckets.get(key);
    if (list) list.push(card);
    else buckets.set(key, [card]);
  }
  return buckets;
}

function packTagStacksWithoutOverlap(stacks: StackBounds[]): CodexTagStackGroup[] {
  const groups: CodexTagStackGroup[] = [];
  let cursorX = CODEX_LAYOUT_ORIGIN_X;
  let cursorY = CODEX_LAYOUT_ORIGIN_Y;
  let rowHeight = 0;
  const rowStartX = CODEX_LAYOUT_ORIGIN_X;
  const maxRight = rowStartX + CODEX_TAG_STACK_ROW_MAX_W;

  for (const stack of stacks) {
    if (cursorX > rowStartX && cursorX + stack.width > maxRight) {
      cursorX = rowStartX;
      cursorY += rowHeight + CODEX_LAYOUT_STACK_GAP_Y;
      rowHeight = 0;
    }

    const position = { x: cursorX, y: cursorY };
    groups.push({
      id: stack.id,
      tagKey: stack.tagKey,
      label: stack.label,
      labelKey: stack.labelKey,
      position,
      width: stack.width,
      height: stack.height,
      cardIds: stack.cardIds,
      childPositions: stack.childPositions,
    });

    cursorX += stack.width + CODEX_LAYOUT_STACK_GAP_X;
    rowHeight = Math.max(rowHeight, stack.height);
  }

  return groups;
}

function layoutByPrimaryTagStacks(cards: readonly LayoutCard[]): CodexTagLayoutResult {
  const buckets = assignCardsToPrimaryTagStacks(cards);

  const membershipCounts = new Map<string, number>();
  for (const card of cards) {
    const seen = new Set<string>();
    for (const raw of card.tags ?? []) {
      const key = tagMembershipKey(raw);
      if (key === UNTAGGED_BUCKET || seen.has(key)) continue;
      seen.add(key);
      membershipCounts.set(key, (membershipCounts.get(key) ?? 0) + 1);
    }
    if (!card.tags?.length) {
      membershipCounts.set(UNTAGGED_BUCKET, (membershipCounts.get(UNTAGGED_BUCKET) ?? 0) + 1);
    }
  }

  const keys = [...buckets.keys()].sort((a, b) => {
    if (a === UNTAGGED_BUCKET) return 1;
    if (b === UNTAGGED_BUCKET) return -1;
    const countA = membershipCounts.get(a) ?? buckets.get(a)?.length ?? 0;
    const countB = membershipCounts.get(b) ?? buckets.get(b)?.length ?? 0;
    if (countA !== countB) return countB - countA;
    const labelA = buckets.get(a)?.[0] ? primaryTagLabel(buckets.get(a)![0]!) : a;
    const labelB = buckets.get(b)?.[0] ? primaryTagLabel(buckets.get(b)![0]!) : b;
    return labelA.localeCompare(labelB, undefined, { sensitivity: 'base' });
  });

  const stackBounds = keys.map((key) => {
    const group = buckets.get(key) ?? [];
    const label = key === UNTAGGED_BUCKET ? '' : primaryTagLabel(group[0]!) || key;
    return buildGroupBoardBounds(codexTagGroupNodeId(key), key, label, group);
  });
  const groups = packTagStacksWithoutOverlap(stackBounds);

  return { absolutePositions: absolutePositionsFromPackedStacks(groups), groups };
}

function layoutByChosenTagStacks(
  cards: readonly LayoutCard[],
  chosen: Extract<CodexTagGroupCriterion, { mode: 'tag' }>,
): CodexTagLayoutResult {
  const buckets = assignCardsToChosenTagStacks(cards, chosen.tagKey);
  const keys = [chosen.tagKey, WITHOUT_TAG_BUCKET].filter(
    (key) => (buckets.get(key)?.length ?? 0) > 0,
  );

  const stackBounds = keys.map((key) => {
    const group = buckets.get(key) ?? [];
    if (key === WITHOUT_TAG_BUCKET) {
      return buildGroupBoardBounds(codexTagGroupNodeId(key), key, '', group, WITHOUT_TAG_LABEL_KEY);
    }
    return buildGroupBoardBounds(codexTagGroupNodeId(key), key, chosen.label, group);
  });
  const groups = packTagStacksWithoutOverlap(stackBounds);

  return { absolutePositions: absolutePositionsFromPackedStacks(groups), groups };
}

/**
 * Stacks cards by tag criterion.
 * - `primary` (default): one column per `tags[0]` (untagged last).
 * - `tag`: membership in the chosen tag vs “without this tag”.
 * Stacks use group chrome (header + padding) and pack in rows without AABB overlap.
 */
export function layoutByTagStacks(
  cards: readonly LayoutCard[],
  criterion: CodexTagGroupCriterion = DEFAULT_CODEX_TAG_GROUP_CRITERION,
): CodexTagLayoutResult {
  if (criterion.mode === 'tag') {
    return layoutByChosenTagStacks(cards, criterion);
  }
  return layoutByPrimaryTagStacks(cards);
}

/**
 * Stacks cards by narrative layer (fabula, sjuzhet, unset). Unset is last.
 * Fabula/unset stacks follow fabulaOrder; sjuzhet stays chronological.
 */
export function layoutByLayerStacks(cards: readonly LayoutCard[]): CodexTagLayoutResult {
  const buckets = assignCardsToLayerStacks(cards);
  const keys = (['fabula', 'sjuzhet', LAYER_UNSET_BUCKET] as const).filter(
    (key) => (buckets.get(key)?.length ?? 0) > 0,
  );

  const stackBounds = keys.map((key) => {
    const group = buckets.get(key) ?? [];
    const sortCompare =
      key === 'fabula' || key === LAYER_UNSET_BUCKET
        ? compareByCodexIdRanks(codexIdRankTable(fabulaViewIds(group)))
        : compareCodexCardsForLayout;
    return buildGroupBoardBounds(
      codexLayerGroupNodeId(key),
      key,
      '',
      group,
      LAYER_STACK_LABEL_KEYS[key],
      sortCompare,
    );
  });
  const groups = packTagStacksWithoutOverlap(stackBounds);

  return { absolutePositions: absolutePositionsFromPackedStacks(groups), groups };
}

function compareByCodexIdRanks(ranks: Map<string, number>) {
  return (a: LayoutCard, b: LayoutCard): number =>
    (ranks.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (ranks.get(b.id) ?? Number.MAX_SAFE_INTEGER);
}

/** @deprecated Use {@link layoutByTagStacks}; kept for tests migrating from primary-tag bands. */
export function layoutByPrimaryTag(
  cards: readonly LayoutCard[],
): Record<string, CodexLayoutPosition> {
  return layoutByTagStacks(cards).absolutePositions;
}

/** Connected components via union-find on undirected relations. */
export function connectedCardComponents(
  cardIds: readonly string[],
  relations: readonly Pick<CodexRelation, 'sourceId' | 'targetId'>[],
): string[][] {
  const parent = new Map<string, string>();
  for (const id of cardIds) parent.set(id, id);

  const find = (id: string): string => {
    let cur = id;
    while (parent.get(cur) !== cur) {
      const p = parent.get(cur)!;
      parent.set(cur, parent.get(p)!);
      cur = parent.get(cur)!;
    }
    return cur;
  };

  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const idSet = new Set(cardIds);
  for (const rel of relations) {
    if (!idSet.has(rel.sourceId) || !idSet.has(rel.targetId)) continue;
    union(rel.sourceId, rel.targetId);
  }

  const groups = new Map<string, string[]>();
  for (const id of cardIds) {
    const root = find(id);
    const list = groups.get(root);
    if (list) list.push(id);
    else groups.set(root, [id]);
  }

  return [...groups.values()];
}

function buildRelationClusterBounds(clusterIndex: number, ids: readonly string[]): StackBounds {
  const ordered = [...ids];
  const cols = Math.min(CODEX_LAYOUT_COLS, Math.max(1, ordered.length));
  const childPositions = packIdsInGrid(ordered, {
    cols,
    originX: 0,
    originY: 0,
    scatter: true,
  });
  const rows = Math.max(1, Math.ceil(ordered.length / cols));
  const width = cols * CODEX_LAYOUT_CELL_W + CODEX_LAYOUT_SCATTER_MAX;
  const height = rows * CODEX_LAYOUT_CELL_H + CODEX_LAYOUT_SCATTER_MAX;

  return {
    id: `relation-cluster-${clusterIndex}`,
    tagKey: String(clusterIndex),
    label: '',
    cardIds: ordered,
    width,
    height,
    childPositions,
  };
}

function absolutePositionsFromPackedStacks(
  groups: readonly CodexTagStackGroup[],
): Record<string, CodexLayoutPosition> {
  const absolutePositions: Record<string, CodexLayoutPosition> = {};
  for (const group of groups) {
    for (const cardId of group.cardIds) {
      const rel = group.childPositions[cardId]!;
      absolutePositions[cardId] = {
        x: group.position.x + rel.x,
        y: group.position.y + rel.y,
      };
    }
  }
  return absolutePositions;
}

/**
 * Pack each connected component as a compact grid; place cluster bounding boxes in rows
 * with the same non-overlapping gaps as tag/layer stacks. Orphans share a final band.
 */
export function layoutByRelations(
  cards: readonly LayoutCard[],
  relations: readonly Pick<CodexRelation, 'sourceId' | 'targetId'>[],
): Record<string, CodexLayoutPosition> {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const components = connectedCardComponents(
    cards.map((c) => c.id),
    relations,
  );

  const clusters: string[][] = [];
  const orphans: string[] = [];
  for (const component of components) {
    if (component.length <= 1) {
      orphans.push(...component);
    } else {
      clusters.push(
        [...component].sort((a, b) => compareCodexCardsForLayout(byId.get(a)!, byId.get(b)!)),
      );
    }
  }

  clusters.sort((a, b) => compareCodexCardsForLayout(byId.get(a[0]!)!, byId.get(b[0]!)!));
  orphans.sort((a, b) => compareCodexCardsForLayout(byId.get(a)!, byId.get(b)!));

  const positions: Record<string, CodexLayoutPosition> = {};

  const clusterBounds = clusters.map((cluster, index) =>
    buildRelationClusterBounds(index, cluster),
  );
  const packedClusters = packTagStacksWithoutOverlap(clusterBounds);
  Object.assign(positions, absolutePositionsFromPackedStacks(packedClusters));

  if (orphans.length === 0) return positions;

  let orphanOriginY = CODEX_LAYOUT_ORIGIN_Y;
  if (packedClusters.length > 0) {
    orphanOriginY =
      Math.max(...packedClusters.map((g) => g.position.y + g.height)) + CODEX_LAYOUT_BAND_GAP;
  }

  const orphanPositions = packIdsInGrid(orphans, { originY: orphanOriginY });
  Object.assign(positions, orphanPositions);

  return positions;
}

export function layoutCodexCards(
  strategy: CodexAutoLayoutStrategy,
  cards: readonly LayoutCard[],
  relations: readonly Pick<CodexRelation, 'sourceId' | 'targetId'>[] = [],
): Record<string, CodexLayoutPosition> {
  switch (strategy) {
    case 'classicGrid':
      return layoutClassicGrid(cards);
    case 'byTag':
      return layoutByTagStacks(cards).absolutePositions;
    case 'byLayer':
      return layoutByLayerStacks(cards).absolutePositions;
    case 'byRelation':
      return layoutByRelations(cards, relations);
  }
}

/** AABB overlap check for tests (axis-aligned, exclusive edges). */
export function codexLayoutPositionsOverlap(
  positions: Record<string, CodexLayoutPosition>,
  width = CODEX_POST_IT_W,
  height = CODEX_POST_IT_H,
): boolean {
  const entries = Object.entries(positions);
  for (let i = 0; i < entries.length; i += 1) {
    const [, a] = entries[i]!;
    for (let j = i + 1; j < entries.length; j += 1) {
      const [, b] = entries[j]!;
      const overlapX = a.x < b.x + width && a.x + width > b.x;
      const overlapY = a.y < b.y + height && a.y + height > b.y;
      if (overlapX && overlapY) return true;
    }
  }
  return false;
}

export function codexLayoutGroupsOverlap(
  groups: readonly Pick<CodexTagStackGroup, 'position' | 'width' | 'height'>[],
): boolean {
  for (let i = 0; i < groups.length; i += 1) {
    const a = groups[i]!;
    for (let j = i + 1; j < groups.length; j += 1) {
      const b = groups[j]!;
      const overlapX =
        a.position.x < b.position.x + b.width && a.position.x + a.width > b.position.x;
      const overlapY =
        a.position.y < b.position.y + b.height && a.position.y + a.height > b.position.y;
      if (overlapX && overlapY) return true;
    }
  }
  return false;
}
