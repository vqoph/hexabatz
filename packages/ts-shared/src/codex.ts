/**
 * Codex model types, local tag/Fabula/normalize rules, and thin wrappers over
 * hexabatz-core WASM (document order, unified views, search ids, diff text).
 */

import {
  CODEX_CARD_COLOR_YELLOW,
  CODEX_CARD_COLOR_TOKENS,
  isCodexCardColor,
  codexCardColorPalette,
  isCodexCardColorForLayer,
  resolveCodexCardColor,
  codexCardColorAfterLayerChange,
  type CodexCardColor,
} from './codex-colors';
import { requireHexabatzCoreWasm } from './wasm/core-api';

export type { CodexCardColor, CodexCardColorScheme, CodexCardColorStyle } from './codex-colors';
export {
  CODEX_CARD_COLOR_YELLOW,
  CODEX_CARD_COLOR_TOKENS,
  isCodexCardColor,
  codexCardColorPalette,
  isCodexCardColorForLayer,
  resolveCodexCardColor,
  codexCardColorAfterLayerChange,
};

export type CodexLayer = 'fabula' | 'sjuzhet';

export interface CodexCardPosition {
  x: number;
  y: number;
}

export interface CodexCard {
  id: string;
  title: string;
  body: string;
  /** @deprecated Prefer `tags`. Merged into tags on normalize. */
  kind?: string;
  layer?: CodexLayer;
  tags?: string[];
  /** Stable color token; omit / yellow → default post-it yellow. */
  color?: CodexCardColor;
  position?: CodexCardPosition;
  order?: number;
  /** Author-defined sequence in the Fabula narration view (parallel to document `order`). */
  fabulaOrder?: number;
  createdAt: string;
  updatedAt: string;
}

/** Narrow key for document / Fabula / Sjuzhet ordering (hot path → core). */
export type CodexOrderKey = {
  id: string;
  order?: number;
  fabulaOrder?: number;
  layer?: CodexLayer;
  createdAt: string;
};

/** Narrow doc for search (hot path → core). */
export type CodexSearchDoc = {
  id: string;
  title: string;
  body: string;
  tags?: string[];
  kind?: string;
};

export type FabulaNarrationSortable = Pick<
  CodexCard,
  'id' | 'fabulaOrder' | 'order' | 'createdAt' | 'layer'
>;

export type FabulaNarrationPartition<T extends FabulaNarrationSortable> = {
  fabulaLayer: T[];
  unsetLayer: T[];
};

export type SjuzhetSortable = Pick<CodexCard, 'id' | 'order' | 'createdAt' | 'layer'>;

export type SjuzhetPartition<T extends SjuzhetSortable> = {
  sjuzhetLayer: T[];
  unsetLayer: T[];
};

export type CodexViews = {
  all: string[];
  fabulaLayer: string[];
  fabulaUnset: string[];
  sjuzhetLayer: string[];
  sjuzhetUnset: string[];
};

export interface CodexRelation {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
}

export interface CodexFile {
  cards: CodexCard[];
  relations: CodexRelation[];
}

export const EMPTY_CODEX_FILE: CodexFile = { cards: [], relations: [] };

function core() {
  return requireHexabatzCoreWasm();
}

function parseJsonArray<T>(raw: string): T[] {
  return JSON.parse(raw) as T[];
}

function isFabulaNarrationFabulaLayer(card: Pick<CodexCard, 'layer'>): boolean {
  return card.layer === 'fabula';
}

export function toCodexOrderKey(
  card: Pick<CodexCard, 'id' | 'order' | 'fabulaOrder' | 'layer' | 'createdAt'>,
): CodexOrderKey {
  const key: CodexOrderKey = { id: card.id, createdAt: card.createdAt };
  if (card.order !== undefined) key.order = card.order;
  if (card.fabulaOrder !== undefined) key.fabulaOrder = card.fabulaOrder;
  if (card.layer !== undefined) key.layer = card.layer;
  return key;
}

export function toCodexSearchDoc(
  card: Pick<CodexCard, 'id' | 'title' | 'body' | 'tags' | 'kind'>,
): CodexSearchDoc {
  const doc: CodexSearchDoc = {
    id: card.id,
    title: card.title,
    body: card.body,
  };
  if (card.tags !== undefined) doc.tags = card.tags;
  if (card.kind !== undefined) doc.kind = card.kind;
  return doc;
}

/** Hydrate ordered ids back to objects (skips unknown ids). */
export function hydrateCodexByIds<T extends { id: string }>(
  ids: readonly string[],
  items: readonly T[],
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const out: T[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (item !== undefined) out.push(item);
  }
  return out;
}

/** Rank table from ordered ids (for layout sorts without pairwise WASM). */
export function codexIdRankTable(orderedIds: readonly string[]): Map<string, number> {
  const ranks = new Map<string, number>();
  orderedIds.forEach((id, index) => {
    ranks.set(id, index);
  });
  return ranks;
}

export function documentOrderIds(
  keys: readonly Pick<CodexCard, 'id' | 'order' | 'createdAt' | 'fabulaOrder' | 'layer'>[],
): string[] {
  return parseJsonArray<string>(
    core().documentOrderIdsJson(JSON.stringify(keys.map(toCodexOrderKey))),
  );
}

/** Ordered id blocks for all / Fabula / Sjuzhet views (single core call). */
export function codexViews(
  keys: readonly Pick<CodexCard, 'id' | 'order' | 'createdAt' | 'fabulaOrder' | 'layer'>[],
): CodexViews {
  return JSON.parse(core().codexViewsJson(JSON.stringify(keys.map(toCodexOrderKey)))) as CodexViews;
}

export function fabulaViewIds(
  keys: readonly Pick<CodexCard, 'id' | 'order' | 'createdAt' | 'fabulaOrder' | 'layer'>[],
): string[] {
  const views = codexViews(keys);
  return [...views.fabulaLayer, ...views.fabulaUnset];
}

export function sjuzhetViewIds(
  keys: readonly Pick<CodexCard, 'id' | 'order' | 'createdAt' | 'fabulaOrder' | 'layer'>[],
): string[] {
  const views = codexViews(keys);
  return [...views.sjuzhetLayer, ...views.sjuzhetUnset];
}

/** Fabula-layer cards first (narration order); unset-layer cards last, separate block. */
export function partitionFabulaNarrationMembers<T extends FabulaNarrationSortable>(
  cards: readonly T[],
): FabulaNarrationPartition<T> {
  const views = codexViews(cards);
  return {
    fabulaLayer: hydrateCodexByIds(views.fabulaLayer, cards),
    unsetLayer: hydrateCodexByIds(views.fabulaUnset, cards),
  };
}

export function fabulaNarrationViewCards<T extends FabulaNarrationSortable>(
  cards: readonly T[],
): T[] {
  return hydrateCodexByIds(fabulaViewIds(cards), cards);
}

export function nextFabulaOrder(
  cards: readonly Pick<CodexCard, 'layer' | 'fabulaOrder'>[],
): number {
  let max = -1;
  for (const card of cards) {
    if (!isFabulaNarrationFabulaLayer(card)) continue;
    if (card.fabulaOrder !== undefined) max = Math.max(max, card.fabulaOrder);
  }
  return max + 1;
}

/** Reassign `fabulaOrder` 0…n-1 for fabula-layer cards only; other cards unchanged. */
export function reorderFabulaNarrationSequence(
  cards: readonly CodexCard[],
  orderedFabulaLayerIds: readonly string[],
): CodexCard[] {
  const fabulaCards = cards.filter(isFabulaNarrationFabulaLayer);
  const fabulaIdSet = new Set(fabulaCards.map((c) => c.id));
  if (orderedFabulaLayerIds.length !== fabulaCards.length) return [...cards];
  for (const id of orderedFabulaLayerIds) {
    if (!fabulaIdSet.has(id)) return [...cards];
  }
  const orderMap = new Map(orderedFabulaLayerIds.map((id, index) => [id, index]));
  return cards.map((card) => {
    const nextOrder = orderMap.get(card.id);
    if (nextOrder === undefined) return card;
    return { ...card, fabulaOrder: nextOrder };
  });
}

/** Layer / membership patches that keep `fabulaOrder` consistent with narration rules. */
export function mergeFabulaOrderIntoCardPatch(
  card: CodexCard,
  cards: readonly CodexCard[],
  patch: Partial<CodexCard>,
): Partial<CodexCard> {
  const mergedLayer = patch.layer !== undefined ? patch.layer : card.layer;
  if (mergedLayer === 'sjuzhet') {
    return { ...patch, fabulaOrder: undefined };
  }
  if (
    patch.layer === 'fabula' &&
    card.fabulaOrder === undefined &&
    patch.fabulaOrder === undefined
  ) {
    return { ...patch, fabulaOrder: nextFabulaOrder(cards) };
  }
  return patch;
}

/** Sjuzhet-layer cards first (document order); unset-layer cards last, separate block. */
export function partitionSjuzhetMembers<T extends SjuzhetSortable>(
  cards: readonly T[],
): SjuzhetPartition<T> {
  const views = codexViews(cards);
  return {
    sjuzhetLayer: hydrateCodexByIds(views.sjuzhetLayer, cards),
    unsetLayer: hydrateCodexByIds(views.sjuzhetUnset, cards),
  };
}

export function sjuzhetViewCards<T extends SjuzhetSortable>(cards: readonly T[]): T[] {
  return hydrateCodexByIds(sjuzhetViewIds(cards), cards);
}

export function normalizeTagLabel(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';
  const chars = [...collapsed];
  chars[0] = chars[0]!.toLocaleUpperCase();
  return chars.join('');
}

export function tagKey(label: string): string {
  return normalizeTagLabel(label).toLowerCase();
}

/** All distinct tag labels used across codex cards (includes legacy `kind`). */
export function collectDocumentTags(cards: readonly Pick<CodexCard, 'tags' | 'kind'>[]): string[] {
  return dedupeCodexTags(
    cards.flatMap((card) => [...(card.tags ?? []), ...(card.kind ? [card.kind] : [])]),
  );
}

export function dedupeCodexTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const label = normalizeTagLabel(raw);
    if (!label) continue;
    const key = tagKey(label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

/** Merge legacy `kind` into `tags` and omit `kind`. Strip unknown `color` tokens. */
export function normalizeCodexCard(card: CodexCard): CodexCard {
  const tags = dedupeCodexTags([...(card.tags ?? []), ...(card.kind?.trim() ? [card.kind] : [])]);
  const { kind: _kind, color, ...rest } = card;
  const withColor: CodexCard =
    color !== undefined && isCodexCardColor(color) ? { ...rest, color } : rest;
  if (tags.length === 0) {
    const { tags: _tags, ...withoutTags } = withColor;
    return withoutTags;
  }
  return { ...withColor, tags };
}

/**
 * True when the card has no author content: blank title, body, and tags
 * (trim whitespace). Layer, position, order, fabulaOrder, and color alone do not count.
 * Legacy `kind` is treated as a tag.
 */
export function isCodexCardEmpty(
  card: Pick<CodexCard, 'title' | 'body' | 'tags' | 'kind'>,
): boolean {
  if (card.title.trim() !== '') return false;
  if (card.body.trim() !== '') return false;
  const labels = [...(card.tags ?? []), ...(card.kind ? [card.kind] : [])];
  return !labels.some((label) => label.trim() !== '');
}

export function normalizeCodexFileTags(codex: CodexFile): CodexFile {
  return {
    cards: codex.cards.map(normalizeCodexCard),
    relations: codex.relations,
  };
}

/**
 * Stable multi-line text for history line-diff (snapshot Codex vs current).
 * Missing/null/undefined and empty files → `""`.
 */
export function codexFileToDiffText(codex: CodexFile | null | undefined): string {
  if (codex === null || codex === undefined) return '';
  return core().codexFileToDiffTextJson(JSON.stringify(codex));
}

/** Matching card ids for a search query (hot path → core). */
export function filterCodexCardIds(cards: readonly CodexSearchDoc[], query: string): string[] {
  return parseJsonArray<string>(
    core().filterCardsJson(JSON.stringify(cards.map(toCodexSearchDoc)), query),
  );
}

/** Whether a single card matches the search query (projects through {@link filterCodexCardIds}). */
export function cardMatchesQuery(card: CodexSearchDoc, query: string): boolean {
  const id = card.id;
  return filterCodexCardIds([toCodexSearchDoc(card)], query).includes(id);
}
