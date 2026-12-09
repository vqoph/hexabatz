import type { CodexCard } from 'ts-shared';
import {
  collectDocumentTags,
  dedupeCodexTags,
  normalizeCodexCard,
  normalizeTagLabel,
  tagKey,
} from 'ts-shared';

export { collectDocumentTags, normalizeTagLabel, tagKey };

export const dedupeTags = dedupeCodexTags;

export function normalizeCodexCardTags(card: CodexCard): CodexCard {
  return normalizeCodexCard(card);
}

export function normalizeCodexCardsTags(cards: CodexCard[]): CodexCard[] {
  return cards.map(normalizeCodexCard);
}
