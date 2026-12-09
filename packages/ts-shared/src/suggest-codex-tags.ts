import { eng, fra } from 'stopword';
import type { CodexCard } from './codex';
import { collectDocumentTags, normalizeTagLabel, tagKey } from './codex';

export type CodexKeyword = { term: string; score: number };

export type CodexKeywordExtractor = (text: string, top: number) => CodexKeyword[];

export type SuggestCodexTagsInput = {
  manuscript: string;
  cards: readonly Pick<CodexCard, 'id' | 'title' | 'body' | 'tags' | 'kind'>[];
  currentCard: Pick<CodexCard, 'id' | 'title' | 'body' | 'tags' | 'kind'>;
  /** Max candidates to return after ranking (UI paginates further). */
  limit?: number;
  postItBoost?: number;
  /** Server injects RAKE (or another) extractor; web/tests pass a mock or omit for no keywords. */
  extractKeywords?: CodexKeywordExtractor;
};

export type SuggestedCodexTag = {
  label: string;
  score: number;
  fromPostIt: boolean;
  alreadyInDocument: boolean;
};

/** Document-wide tags first, then by descending score. */
export function orderSuggestedCodexTags(
  suggestions: readonly SuggestedCodexTag[],
): SuggestedCodexTag[] {
  return [...suggestions].sort((a, b) => {
    if (a.alreadyInDocument !== b.alreadyInDocument) {
      return a.alreadyInDocument ? -1 : 1;
    }
    return b.score - a.score;
  });
}

const HAS_LETTER = /[a-zàâäéèêëïîôùûüçœæ]/i;

const VALIDATION_STOPWORDS = new Set([...eng, ...fra].map((w) => w.toLowerCase()));

export function isContentToken(token: string): boolean {
  const t = token.trim();
  if (t.length < 2) return false;
  if (/^-+$/.test(t) || /^[\u2013\u2014]+$/.test(t)) return false;
  if (!HAS_LETTER.test(t)) return false;
  const letters = (t.match(/[a-zàâäéèêëïîôùûüçœæ]/gi) ?? []).length;
  if (letters / t.length < 0.6) return false;
  if (/^[\W_]+$/.test(t)) return false;
  return true;
}

export function isValidKeywordTerm(term: string): boolean {
  const parts = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 2) return false;
  if (parts.some((p) => !isContentToken(p) || VALIDATION_STOPWORDS.has(p))) return false;
  if (parts.length === 1 && parts[0]!.length < 4) return false;
  return true;
}

const noopExtractKeywords: CodexKeywordExtractor = () => [];

function cardPlainText(card: Pick<CodexCard, 'title' | 'body'>): string {
  return `${card.title ?? ''}\n${card.body ?? ''}`.trim();
}

function stripMarkdownNoise(text: string): string {
  return text.replace(/[#>*_`~\[\](){}|\\]/g, ' ');
}

/** User-assigned or document tags — looser than keyword extraction rules. */
function isAssignableTagLabel(normalized: string): boolean {
  if (!normalized || normalized.length < 2) return false;
  if (/^-+$/.test(normalized)) return false;
  if (!/[a-zàâäéèêëïîôùûüçœæ]/i.test(normalized)) return false;
  if (/^[\W_]+$/.test(normalized)) return false;
  return true;
}

/**
 * Rank tag suggestions: keywords on manuscript + all notes, boost terms present
 * in the current post-it, and surface existing document tags that match.
 */
export function suggestCodexTags(input: SuggestCodexTagsInput): SuggestedCodexTag[] {
  const {
    manuscript,
    cards,
    currentCard,
    limit = 80,
    postItBoost = 2.5,
    extractKeywords = noopExtractKeywords,
  } = input;

  const assigned = new Set(
    [...(currentCard.tags ?? []), ...(currentCard.kind?.trim() ? [currentCard.kind] : [])].map(
      tagKey,
    ),
  );

  const otherCardsText = cards
    .filter((c) => c.id !== currentCard.id)
    .map(cardPlainText)
    .filter(Boolean)
    .join('\n\n');

  const corpusText = [stripMarkdownNoise(manuscript), otherCardsText, cardPlainText(currentCard)]
    .filter(Boolean)
    .join('\n\n');

  const postItText = cardPlainText(currentCard);
  const postItKeywords = extractKeywords(postItText, 30);
  const postItKeys = new Set(postItKeywords.map((k) => tagKey(k.term)));
  const postItPlain = stripMarkdownNoise(postItText).toLowerCase();

  const docKeywords = extractKeywords(corpusText, 60);
  const scores = new Map<string, SuggestedCodexTag>();

  const bump = (
    label: string,
    score: number,
    fromPostIt: boolean,
    alreadyInDocument: boolean,
    fromKeyword: boolean,
  ) => {
    const normalized = normalizeTagLabel(label);
    if (!isAssignableTagLabel(normalized)) return;
    if (fromKeyword && !isValidKeywordTerm(normalized)) return;
    const key = tagKey(normalized);
    if (assigned.has(key)) return;
    const prev = scores.get(key);
    if (!prev || score > prev.score) {
      scores.set(key, {
        label: prev?.label ?? normalized,
        score,
        fromPostIt: fromPostIt || Boolean(prev?.fromPostIt),
        alreadyInDocument: alreadyInDocument || Boolean(prev?.alreadyInDocument),
      });
    } else {
      scores.set(key, {
        ...prev,
        fromPostIt: prev.fromPostIt || fromPostIt,
        alreadyInDocument: prev.alreadyInDocument || alreadyInDocument,
      });
    }
  };

  for (const kw of docKeywords) {
    const inPostIt =
      postItKeys.has(tagKey(kw.term)) ||
      (postItPlain.length > 0 && postItPlain.includes(kw.term.toLowerCase()));
    bump(kw.term, kw.score * (inPostIt ? postItBoost : 1), inPostIt, false, true);
  }

  for (const kw of postItKeywords) {
    bump(kw.term, kw.score * postItBoost, true, false, true);
  }

  const docTags = collectDocumentTags(cards);
  for (const tag of docTags) {
    const key = tagKey(tag);
    if (assigned.has(key)) continue;
    const inPostIt = postItPlain.includes(key) || postItKeys.has(key);
    const existing = scores.get(key);
    const base = existing?.score ?? 0.35;
    bump(tag, base * (inPostIt ? postItBoost : 1.15) + 0.2, inPostIt, true, false);
  }

  return orderSuggestedCodexTags([...scores.values()]).slice(0, limit);
}

export function filterSuggestedTags(
  suggestions: readonly SuggestedCodexTag[],
  query: string,
): SuggestedCodexTag[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...suggestions];
  return suggestions.filter((s) => s.label.toLowerCase().includes(q));
}

/** Whether the user can add a new tag from the combobox search query. */
export function canCreateCodexTagLabel(
  query: string,
  selected: readonly string[],
  suggestions: readonly Pick<SuggestedCodexTag, 'label'>[],
): { canCreate: boolean; label: string } {
  const label = normalizeTagLabel(query);
  if (!isAssignableTagLabel(label)) {
    return { canCreate: false, label };
  }
  const key = tagKey(label);
  if (selected.some((t) => tagKey(t) === key)) {
    return { canCreate: false, label };
  }
  if (suggestions.some((s) => tagKey(s.label) === key)) {
    return { canCreate: false, label };
  }
  return { canCreate: true, label };
}
