import { describe, expect, it } from 'vitest';
import { reorderCodexTags } from './reorder-codex-tags';

describe('reorderCodexTags', () => {
  const tags = ['alpha', 'beta', 'gamma'];

  it('moves an item forward', () => {
    expect(reorderCodexTags(tags, 0, 2)).toEqual(['beta', 'gamma', 'alpha']);
  });

  it('moves an item backward', () => {
    expect(reorderCodexTags(tags, 2, 0)).toEqual(['gamma', 'alpha', 'beta']);
  });

  it('returns the same reference when indices match', () => {
    expect(reorderCodexTags(tags, 1, 1)).toBe(tags);
  });
});
