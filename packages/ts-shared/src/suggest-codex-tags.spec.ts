import { describe, expect, it } from 'vitest';
import {
  canCreateCodexTagLabel,
  filterSuggestedTags,
  isValidKeywordTerm,
  orderSuggestedCodexTags,
  suggestCodexTags,
  type CodexKeywordExtractor,
} from './suggest-codex-tags';

/** Mock extractor for ranking tests (mirrors API spec mock). */
const mockHarborExtractor: CodexKeywordExtractor = (text, top) => {
  const cleaned = text.toLowerCase();
  const terms: { term: string; score: number }[] = [];
  if (cleaned.includes('harbor')) terms.push({ term: 'harbor', score: 2 });
  if (cleaned.includes('captain')) terms.push({ term: 'captain', score: 1.5 });
  if (cleaned.includes('ledger')) terms.push({ term: 'ledger', score: 1.2 });
  if (cleaned.includes('wizard')) terms.push({ term: 'wizard', score: 1.1 });
  if (cleaned.includes('spell')) terms.push({ term: 'spell', score: 1.0 });
  if (cleaned.includes('tower')) terms.push({ term: 'tower', score: 0.9 });
  if (cleaned.includes('hello')) terms.push({ term: 'hello', score: 0.5 });
  return terms.slice(0, top);
};

describe('suggestCodexTags', () => {
  it('boosts keywords present in the current post-it', () => {
    const manuscript =
      'The harbor ledger records every ship that docks. Merchants trade silk and spice. The captain waits.';
    const cards = [
      {
        id: 'other',
        title: 'Harbor',
        body: 'The harbor ledger is ancient. Ships fill the bay.',
        tags: ['harbor'],
      },
      {
        id: 'current',
        title: '',
        body: 'Captain Elias studies the harbor ledger at dawn.',
        tags: [],
      },
    ];
    const suggestions = suggestCodexTags({
      manuscript,
      cards,
      currentCard: cards[1]!,
      limit: 20,
      extractKeywords: mockHarborExtractor,
    });
    expect(suggestions.length).toBeGreaterThan(0);
    const topLabels = suggestions.slice(0, 8).map((s) => s.label.toLowerCase());
    const hitsPostIt = suggestions.filter((s) => s.fromPostIt);
    expect(hitsPostIt.length).toBeGreaterThan(0);
    expect(
      topLabels.some((l) => l.includes('harbor') || l.includes('ledger') || l.includes('captain')),
    ).toBe(true);
    const harbor = suggestions.find((s) => s.label.toLowerCase() === 'harbor');
    expect(harbor?.label).toBe('Harbor');
  });

  it('excludes tags already assigned to the card', () => {
    const suggestions = suggestCodexTags({
      manuscript: 'Wizard tower magic spell',
      cards: [
        {
          id: 'c1',
          title: 'Wizard',
          body: 'A wizard casts a spell in the tower',
          tags: ['wizard'],
        },
      ],
      currentCard: {
        id: 'c1',
        title: 'Wizard',
        body: 'A wizard casts a spell in the tower',
        tags: ['wizard'],
      },
      extractKeywords: mockHarborExtractor,
    });
    expect(suggestions.every((s) => s.label.toLowerCase() !== 'wizard')).toBe(true);
  });

  it('surfaces existing document tags', () => {
    const suggestions = suggestCodexTags({
      manuscript: 'Short note.',
      cards: [
        { id: 'a', title: 'One', body: 'alpha', tags: ['Faction'] },
        { id: 'b', title: 'Two', body: 'beta mentions Faction wars', tags: [] },
      ],
      currentCard: {
        id: 'b',
        title: 'Two',
        body: 'beta mentions Faction wars',
        tags: [],
      },
    });
    expect(
      suggestions.some((s) => s.alreadyInDocument && s.label.toLowerCase() === 'faction'),
    ).toBe(true);
  });

  it('ranks document tags before higher-scoring keyword-only suggestions', () => {
    const manuscript = 'The harbor ledger records every ship. Merchants trade silk and spice.';
    const suggestions = suggestCodexTags({
      manuscript,
      cards: [
        { id: 'a', title: 'Other', body: 'harbor notes', tags: ['Faction'] },
        {
          id: 'current',
          title: 'Note',
          body: 'A quiet day at the docks.',
          tags: [],
        },
      ],
      currentCard: {
        id: 'current',
        title: 'Note',
        body: 'A quiet day at the docks.',
        tags: [],
      },
      limit: 20,
      extractKeywords: mockHarborExtractor,
    });
    const faction = suggestions.find((s) => s.label.toLowerCase() === 'faction');
    const harbor = suggestions.find((s) => s.label.toLowerCase() === 'harbor');
    expect(faction?.alreadyInDocument).toBe(true);
    expect(harbor).toBeDefined();
    expect((harbor?.score ?? 0) > (faction?.score ?? 0)).toBe(true);
    const factionIdx = suggestions.findIndex((s) => s.label.toLowerCase() === 'faction');
    const harborIdx = suggestions.findIndex((s) => s.label.toLowerCase() === 'harbor');
    expect(factionIdx).toBeGreaterThanOrEqual(0);
    expect(harborIdx).toBeGreaterThanOrEqual(0);
    expect(factionIdx).toBeLessThan(harborIdx);
  });

  it('orderSuggestedCodexTags ranks document tags before higher-scoring keywords', () => {
    const shuffled = [
      { label: 'Harbor', score: 2, fromPostIt: true, alreadyInDocument: false },
      { label: 'Captain', score: 0.5, fromPostIt: false, alreadyInDocument: true },
      { label: 'Ledger', score: 1.2, fromPostIt: false, alreadyInDocument: false },
    ];
    expect(orderSuggestedCodexTags(shuffled).map((s) => s.label)).toEqual([
      'Captain',
      'Harbor',
      'Ledger',
    ]);
  });

  it('orderSuggestedCodexTags surfaces document tags in the first UI page slice', () => {
    const keywordHeavy = Array.from({ length: 25 }, (_, i) => ({
      label: `kw${i}`,
      score: 2 - i * 0.01,
      fromPostIt: true,
      alreadyInDocument: false,
    }));
    const apiOrder = [
      ...keywordHeavy,
      { label: 'Faction', score: 0.6, fromPostIt: false, alreadyInDocument: true },
    ];
    const firstPage = orderSuggestedCodexTags(apiOrder).slice(0, 20);
    expect(firstPage[0]?.label).toBe('Faction');
  });

  it('canCreateCodexTagLabel allows new labels not in suggestions or selected', () => {
    const suggestions = [{ label: 'Harbor', score: 1, fromPostIt: false, alreadyInDocument: true }];
    expect(canCreateCodexTagLabel('New Faction', [], suggestions)).toEqual({
      canCreate: true,
      label: 'New Faction',
    });
    expect(canCreateCodexTagLabel('harbor', [], suggestions).canCreate).toBe(false);
    expect(canCreateCodexTagLabel('Harbor', ['Harbor'], suggestions).canCreate).toBe(false);
    expect(canCreateCodexTagLabel('Dock', ['Harbor'], suggestions)).toEqual({
      canCreate: true,
      label: 'Dock',
    });
    expect(canCreateCodexTagLabel('a', [], suggestions).canCreate).toBe(false);
    expect(canCreateCodexTagLabel('  ', [], suggestions).canCreate).toBe(false);
  });

  it('filterSuggestedTags narrows by query', () => {
    const filtered = filterSuggestedTags(
      [
        { label: 'Harbor', score: 1, fromPostIt: true, alreadyInDocument: false },
        { label: 'Captain', score: 0.5, fromPostIt: false, alreadyInDocument: true },
      ],
      'cap',
    );
    expect(filtered.map((s) => s.label)).toEqual(['Captain']);
  });

  it('does not suggest punctuation junk or common verbs', () => {
    const manuscript =
      'The story goes on -- and he was thinking about the harbor ledger. They are walking and saying things.';
    const suggestions = suggestCodexTags({
      manuscript,
      cards: [
        {
          id: 'c1',
          title: 'Note',
          body: 'He was going to see them and say hello -- nothing more.',
          tags: [],
        },
      ],
      currentCard: {
        id: 'c1',
        title: 'Note',
        body: 'He was going to see them and say hello -- nothing more.',
        tags: [],
      },
      limit: 40,
      extractKeywords: mockHarborExtractor,
    });
    const labels = suggestions.map((s) => s.label.toLowerCase());
    expect(labels).not.toContain('--');
    expect(labels.some((l) => l === '--' || /^-+$/.test(l))).toBe(false);
    for (const verb of ['was', 'are', 'going', 'say', 'thinking', 'walking', 'saying']) {
      if (verb.length >= 4) {
        expect(labels).not.toContain(verb);
      }
    }
    expect(labels.some((l) => l.includes('harbor') || l.includes('ledger'))).toBe(true);
  });
});

describe('codex keyword term validation', () => {
  it('rejects -- and short stopword unigrams', () => {
    expect(isValidKeywordTerm('--')).toBe(false);
    expect(isValidKeywordTerm('was')).toBe(false);
    expect(isValidKeywordTerm('être')).toBe(false);
    expect(isValidKeywordTerm('harbor')).toBe(true);
    expect(isValidKeywordTerm('harbor ledger')).toBe(true);
  });
});
