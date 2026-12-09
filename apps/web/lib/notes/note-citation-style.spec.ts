import { beforeAll, describe, expect, it } from 'vitest';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import {
  applyVisualNoteLinkLabels,
  formatNoteCitationDisplay,
  parseNoteLinkLabel,
  wireNoteLinkLabel,
} from './note-citation-style';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('parseNoteLinkLabel', () => {
  it('parses bare and wrapped labels', () => {
    expect(parseNoteLinkLabel('1')).toBe(1);
    expect(parseNoteLinkLabel('[1]')).toBe(1);
    expect(parseNoteLinkLabel('(2)')).toBe(2);
  });
});

describe('formatNoteCitationDisplay / wireNoteLinkLabel', () => {
  it('formats display wrappers and bare wire labels', () => {
    expect(formatNoteCitationDisplay(1, 'brackets')).toBe('[1]');
    expect(formatNoteCitationDisplay(1, 'parentheses')).toBe('(1)');
    expect(wireNoteLinkLabel(1)).toBe('1');
    expect(wireNoteLinkLabel(1).includes('[')).toBe(false);
  });
});

describe('applyVisualNoteLinkLabels', () => {
  it('embeds formatted link text for ephemeral editor markdown', () => {
    expect(applyVisualNoteLinkLabels('See [1](note:note-a).', 'brackets')).toContain(
      '[[1]](note:note-a)',
    );
    expect(applyVisualNoteLinkLabels('See [1](note:note-a).', 'parentheses')).toContain(
      '[(1)](note:note-a)',
    );
  });
});
