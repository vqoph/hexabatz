import { describe, expect, it } from 'vitest';
import { collectDocumentTags, normalizeCodexCardTags } from '@/lib/codex/codex-tags';

describe('codex-tags', () => {
  it('collectDocumentTags aggregates across cards', () => {
    expect(collectDocumentTags([{ tags: ['A'], kind: 'B' }, { tags: ['a', 'C'] }])).toEqual([
      'A',
      'B',
      'C',
    ]);
  });

  it('normalizeCodexCardTags wrapper matches shared normalize', () => {
    const card = normalizeCodexCardTags({
      id: 'x',
      title: '',
      body: '',
      kind: 'Beat',
      createdAt: 't',
      updatedAt: 't',
    });
    expect(card.tags).toEqual(['Beat']);
    expect(card.kind).toBeUndefined();
  });
});
