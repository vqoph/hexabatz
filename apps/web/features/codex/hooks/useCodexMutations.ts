import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createCodexCardId } from '@/lib/codex/codex-mappers';
import {
  isCodexCardEmpty,
  mergeFabulaOrderIntoCardPatch,
  normalizeCodexCard,
  reorderFabulaNarrationSequence,
  type CodexCard,
  type CodexFile,
  type CodexLayer,
  type CodexRelation,
} from 'ts-shared';
import { createCodexCardsFromDrafts, type CodexCardDraft } from './codex-card-factory';

type UseCodexMutationsParams = {
  isReadOnly: boolean;
  updateCodex: (updater: (prev: CodexFile) => CodexFile) => void;
  codexRef: RefObject<CodexFile>;
};

export function useCodexMutations({ isReadOnly, updateCodex, codexRef }: UseCodexMutationsParams) {
  const [expandedCardId, setExpandedCardIdState] = useState<string | null>(null);
  const expandedCardIdRef = useRef<string | null>(null);

  useEffect(() => {
    expandedCardIdRef.current = expandedCardId;
  }, [expandedCardId]);

  const discardEmptyCardIfNeeded = useCallback(
    (cardId: string | null) => {
      if (cardId === null || cardId === '' || isReadOnly) return;
      const card = codexRef.current.cards.find((c) => c.id === cardId);
      if (card === undefined || !isCodexCardEmpty(card)) return;
      updateCodex((prev) => ({
        cards: prev.cards.filter((c) => c.id !== cardId),
        relations: prev.relations.filter((r) => r.sourceId !== cardId && r.targetId !== cardId),
      }));
    },
    [codexRef, isReadOnly, updateCodex],
  );

  /** Clears / switches expanded card; deletes the previous card when it has no content. */
  const setExpandedCardId = useCallback(
    (nextId: string | null) => {
      const prev = expandedCardIdRef.current;
      if (prev !== null && prev !== '' && prev !== nextId) {
        discardEmptyCardIfNeeded(prev);
      }
      expandedCardIdRef.current = nextId;
      setExpandedCardIdState(nextId);
    },
    [discardEmptyCardIfNeeded],
  );

  const createCards = useCallback(
    (
      drafts: CodexCardDraft[],
      options?: { expand?: boolean; defaultLayer?: CodexLayer },
    ): string[] => {
      if (isReadOnly || drafts.length === 0) return [];
      const now = new Date().toISOString();
      const expand = options?.expand ?? true;
      const ids = drafts.map(() => createCodexCardId());
      updateCodex((prev) => {
        const created = createCodexCardsFromDrafts(drafts, prev.cards, ids, {
          now,
          ...(options?.defaultLayer !== undefined ? { defaultLayer: options.defaultLayer } : {}),
        });
        return { ...prev, cards: [...prev.cards, ...created] };
      });
      if (expand && ids[0] !== undefined) {
        setExpandedCardId(ids[0]);
      }
      return ids;
    },
    [isReadOnly, setExpandedCardId, updateCodex],
  );

  const createCard = useCallback(
    (options?: {
      position?: { x: number; y: number };
      defaultLayer?: CodexLayer;
    }): string | undefined => {
      const ids = createCards([{ ...(options?.position ? { position: options.position } : {}) }], {
        expand: true,
        ...(options?.defaultLayer !== undefined ? { defaultLayer: options.defaultLayer } : {}),
      });
      return ids[0];
    },
    [createCards],
  );

  const updateCard = useCallback(
    (cardId: string, patch: Partial<CodexCard>) => {
      if (isReadOnly) return;
      const now = new Date().toISOString();
      updateCodex((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => {
          if (c.id !== cardId) return c;
          const fabulaPatch = mergeFabulaOrderIntoCardPatch(c, prev.cards, patch);
          const merged = { ...c, ...patch, ...fabulaPatch, updatedAt: now };
          if (patch.tags !== undefined || patch.kind !== undefined) {
            return normalizeCodexCard(merged);
          }
          return merged;
        }),
      }));
    },
    [isReadOnly, updateCodex],
  );

  const deleteCard = useCallback(
    (cardId: string) => {
      if (isReadOnly) return;
      updateCodex((prev) => ({
        cards: prev.cards.filter((c) => c.id !== cardId),
        relations: prev.relations.filter((r) => r.sourceId !== cardId && r.targetId !== cardId),
      }));
      if (expandedCardIdRef.current === cardId) {
        expandedCardIdRef.current = null;
        setExpandedCardIdState(null);
      }
    },
    [isReadOnly, updateCodex],
  );

  const reorderFabulaNarration = useCallback(
    (orderedMemberIds: string[]) => {
      if (isReadOnly) return;
      updateCodex((prev) => ({
        ...prev,
        cards: reorderFabulaNarrationSequence(prev.cards, orderedMemberIds),
      }));
    },
    [isReadOnly, updateCodex],
  );

  const createFabulaNarrationCard = useCallback((): string | undefined => {
    const ids = createCards([{}], { expand: true, defaultLayer: 'fabula' });
    return ids[0];
  }, [createCards]);

  const createSjuzhetCard = useCallback((): string | undefined => {
    const ids = createCards([{}], { expand: true, defaultLayer: 'sjuzhet' });
    return ids[0];
  }, [createCards]);

  const reorderCards = useCallback(
    (orderedIds: string[]) => {
      if (isReadOnly) return;
      const orderMap = new Map(orderedIds.map((id, index) => [id, index]));
      updateCodex((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => {
          const order = orderMap.get(c.id);
          return order === undefined ? c : { ...c, order };
        }),
      }));
    },
    [isReadOnly, updateCodex],
  );

  const upsertRelation = useCallback(
    (relation: CodexRelation) => {
      if (isReadOnly) return;
      updateCodex((prev) => {
        const without = prev.relations.filter((r) => r.id !== relation.id);
        return { ...prev, relations: [...without, relation] };
      });
    },
    [isReadOnly, updateCodex],
  );

  const deleteRelation = useCallback(
    (relationId: string) => {
      if (isReadOnly) return;
      updateCodex((prev) => ({
        ...prev,
        relations: prev.relations.filter((r) => r.id !== relationId),
      }));
    },
    [isReadOnly, updateCodex],
  );

  const applyCardPositions = useCallback(
    (positions: Record<string, { x: number; y: number }>) => {
      if (isReadOnly) return;
      updateCodex((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => {
          const pos = positions[c.id];
          return pos !== undefined ? { ...c, position: pos } : c;
        }),
      }));
    },
    [isReadOnly, updateCodex],
  );

  return {
    expandedCardId,
    setExpandedCardId,
    createCard,
    createCards,
    updateCard,
    deleteCard,
    reorderCards,
    reorderFabulaNarration,
    createFabulaNarrationCard,
    createSjuzhetCard,
    upsertRelation,
    deleteRelation,
    applyCardPositions,
  };
}
