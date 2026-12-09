import { nextFabulaOrder, type CodexCard, type CodexLayer } from 'ts-shared';

export type CodexCardDraft = {
  title?: string;
  body?: string;
  position?: { x: number; y: number };
  fabulaOrder?: number;
  layer?: CodexLayer;
};

/** Pure factory: build new cards from drafts against the current card list. */
export function createCodexCardsFromDrafts(
  drafts: CodexCardDraft[],
  existingCards: CodexCard[],
  ids: string[],
  options?: { defaultLayer?: CodexLayer; now?: string },
): CodexCard[] {
  const now = options?.now ?? new Date().toISOString();
  const defaultLayer = options?.defaultLayer;
  const maxOrder = existingCards.reduce((max, c) => Math.max(max, c.order ?? -1), -1);
  let nextFabula = nextFabulaOrder(existingCards);
  return drafts.map((draft, index) => {
    const layer = draft.layer ?? defaultLayer;
    const fabulaOrder =
      draft.fabulaOrder !== undefined
        ? draft.fabulaOrder
        : layer === 'fabula'
          ? nextFabula++
          : undefined;
    return {
      id: ids[index]!,
      title: draft.title ?? '',
      body: draft.body ?? '',
      createdAt: now,
      updatedAt: now,
      order: maxOrder + 1 + index,
      ...(draft.position ? { position: draft.position } : {}),
      ...(layer ? { layer } : {}),
      ...(fabulaOrder !== undefined ? { fabulaOrder } : {}),
    };
  });
}
