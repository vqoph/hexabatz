import { describe, expect, it } from 'vitest';
import {
  codexIdRankTable,
  dedupeCodexTags,
  hydrateCodexByIds,
  isCodexCardEmpty,
  mergeFabulaOrderIntoCardPatch,
  nextFabulaOrder,
  normalizeCodexCard,
  normalizeTagLabel,
  reorderFabulaNarrationSequence,
  toCodexOrderKey,
  toCodexSearchDoc,
  type CodexCard,
} from './codex';

function card(id: string, overrides: Partial<CodexCard> = {}): CodexCard {
  return {
    id,
    title: id,
    body: '',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function emptyCard(overrides: Partial<CodexCard> = {}): CodexCard {
  return card('c1', { title: '', ...overrides });
}

describe('codex TS glue', () => {
  it('projects order keys and search docs without dropping known fields', () => {
    const c = card('a', {
      order: 2,
      fabulaOrder: 1,
      layer: 'fabula',
      tags: ['Hero'],
      kind: 'legacy',
    });
    expect(toCodexOrderKey(c)).toEqual({
      id: 'a',
      order: 2,
      fabulaOrder: 1,
      layer: 'fabula',
      createdAt: '2024-01-01T00:00:00.000Z',
    });
    expect(toCodexSearchDoc(c)).toEqual({
      id: 'a',
      title: 'a',
      body: '',
      tags: ['Hero'],
      kind: 'legacy',
    });
  });

  it('hydrates ordered ids back to objects', () => {
    const cards = [card('b'), card('a'), card('c')];
    expect(hydrateCodexByIds(['a', 'c', 'missing', 'b'], cards).map((x) => x.id)).toEqual([
      'a',
      'c',
      'b',
    ]);
  });

  it('builds a rank table from ordered ids', () => {
    expect([...codexIdRankTable(['x', 'y']).entries()]).toEqual([
      ['x', 0],
      ['y', 1],
    ]);
  });
});

describe('codex tags normalize', () => {
  it('merges kind into tags and drops kind', () => {
    const next = normalizeCodexCard({
      id: '1',
      title: 'A',
      body: 'B',
      kind: 'Personnage',
      tags: ['Lieu', 'personnage'],
      createdAt: 't',
      updatedAt: 't',
    });
    expect(next.kind).toBeUndefined();
    expect(next.tags).toEqual(['Lieu', 'Personnage']);
  });

  it('normalizeTagLabel trims, collapses spaces, and capitalizes the first character', () => {
    expect(normalizeTagLabel('harbor')).toBe('Harbor');
    expect(normalizeTagLabel('  faction wars  ')).toBe('Faction wars');
    expect(normalizeTagLabel('élias')).toBe('Élias');
    expect(normalizeTagLabel('FOO')).toBe('FOO');
  });

  it('dedupes case-insensitively', () => {
    expect(dedupeCodexTags(['Foo', 'foo', ' FOO ', 'Bar'])).toEqual(['Foo', 'Bar']);
  });

  it('drops unknown colors without rewriting dates', () => {
    const next = normalizeCodexCard(
      card('1', { color: 'not-a-token', createdAt: '2024-01-01T00:00:00Z', updatedAt: 't' }),
    );
    expect(next.color).toBeUndefined();
    expect(next.createdAt).toBe('2024-01-01T00:00:00Z');
    expect(next.updatedAt).toBe('t');
  });
});

describe('isCodexCardEmpty', () => {
  it('is true for blank title, body, and tags', () => {
    expect(isCodexCardEmpty(emptyCard())).toBe(true);
    expect(isCodexCardEmpty(emptyCard({ title: '  ', body: '\n', tags: ['', '  '] }))).toBe(true);
  });

  it('ignores layer, position, order, and fabulaOrder', () => {
    expect(
      isCodexCardEmpty(
        emptyCard({
          layer: 'fabula',
          position: { x: 10, y: 20 },
          order: 3,
          fabulaOrder: 1,
        }),
      ),
    ).toBe(true);
  });

  it('is false when title, body, tags, or legacy kind has content', () => {
    expect(isCodexCardEmpty(emptyCard({ title: 'Note' }))).toBe(false);
    expect(isCodexCardEmpty(emptyCard({ body: 'text' }))).toBe(false);
    expect(isCodexCardEmpty(emptyCard({ tags: ['Plot'] }))).toBe(false);
    expect(isCodexCardEmpty(emptyCard({ kind: 'Legacy' }))).toBe(false);
  });

  it('stays empty when only color is set', () => {
    expect(isCodexCardEmpty(emptyCard({ color: 'coral' }))).toBe(true);
    expect(isCodexCardEmpty(emptyCard({ color: 'yellow', layer: 'sjuzhet' }))).toBe(true);
  });

  it('is still false when author content exists alongside color', () => {
    expect(isCodexCardEmpty(emptyCard({ title: 'Note', color: 'mint' }))).toBe(false);
  });
});

describe('Fabula local mutate helpers', () => {
  it('nextFabulaOrder is one past the highest fabula-layer fabulaOrder', () => {
    expect(nextFabulaOrder([])).toBe(0);
    expect(
      nextFabulaOrder([
        card('a', { layer: 'fabula', fabulaOrder: 0 }),
        card('b', { layer: 'fabula', fabulaOrder: 4 }),
        card('s', { layer: 'sjuzhet', fabulaOrder: 9 }),
      ]),
    ).toBe(5);
  });

  it('reorderFabulaNarrationSequence rewrites fabula-layer cards only', () => {
    const cards = [
      card('a', { layer: 'fabula', fabulaOrder: 0 }),
      card('b', { fabulaOrder: 1 }),
      card('s', { layer: 'sjuzhet', fabulaOrder: 5 }),
    ];
    const next = reorderFabulaNarrationSequence(cards, ['a']);
    expect(next.find((c) => c.id === 'a')?.fabulaOrder).toBe(0);
    expect(next.find((c) => c.id === 'b')?.fabulaOrder).toBe(1);
    expect(next.find((c) => c.id === 's')?.fabulaOrder).toBe(5);
  });

  it('reorderFabulaNarrationSequence is last-wins on duplicate ids', () => {
    const cards = [
      card('a', { layer: 'fabula', fabulaOrder: 0 }),
      card('b', { layer: 'fabula', fabulaOrder: 1 }),
    ];
    const next = reorderFabulaNarrationSequence(cards, ['a', 'a']);
    expect(next.find((c) => c.id === 'a')?.fabulaOrder).toBe(1);
    expect(next.find((c) => c.id === 'b')?.fabulaOrder).toBe(1);
  });

  it('mergeFabulaOrderIntoCardPatch clears fabulaOrder when layer becomes sjuzhet', () => {
    const c = card('a', { layer: 'fabula', fabulaOrder: 2 });
    const patch = mergeFabulaOrderIntoCardPatch(c, [c], { layer: 'sjuzhet' });
    expect(patch.fabulaOrder).toBeUndefined();
  });

  it('mergeFabulaOrderIntoCardPatch assigns fabulaOrder when layer becomes fabula', () => {
    const c = card('a', {});
    const patch = mergeFabulaOrderIntoCardPatch(c, [c], { layer: 'fabula' });
    expect(patch.fabulaOrder).toBe(0);
  });
});
