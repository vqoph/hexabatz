import { beforeAll, describe, expect, it } from 'vitest';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import {
  collectDocumentCodexTags,
  codexLayoutGroupsOverlap,
  codexLayoutPositionsOverlap,
  connectedCardComponents,
  layoutByLayerStacks,
  layoutByPrimaryTag,
  layoutByRelations,
  layoutByTagStacks,
  layoutChronological,
  layoutClassicGrid,
} from './codex-auto-layout';
import {
  CODEX_LAYOUT_CELL_H,
  CODEX_LAYOUT_CELL_W,
  CODEX_LAYOUT_GUTTER_X,
  CODEX_LAYOUT_GUTTER_Y,
} from './codex-organized-layout';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

const base = {
  order: 0,
  tags: [] as string[],
};

function card(
  id: string,
  overrides: Partial<{
    createdAt: string;
    order: number;
    layer: 'fabula' | 'sjuzhet';
    tags: string[];
  }> = {},
) {
  return {
    id,
    createdAt: overrides.createdAt ?? '2024-01-01T00:00:00.000Z',
    order: overrides.order ?? base.order,
    layer: overrides.layer,
    tags: overrides.tags ?? base.tags,
  };
}

describe('codex layout spacing', () => {
  it('uses generous gutters between grid cells', () => {
    expect(CODEX_LAYOUT_GUTTER_X).toBeGreaterThanOrEqual(48);
    expect(CODEX_LAYOUT_GUTTER_Y).toBeGreaterThanOrEqual(48);
    expect(CODEX_LAYOUT_CELL_W).toBeGreaterThanOrEqual(300 + 48);
    expect(CODEX_LAYOUT_CELL_H).toBeGreaterThanOrEqual(168 + 48);
  });
});

describe('layoutClassicGrid', () => {
  it('orders by order then createdAt and packs a non-overlapping grid', () => {
    const cards = [
      card('c', { order: 2, createdAt: '2024-01-01T00:00:00.000Z' }),
      card('a', { order: 0, createdAt: '2024-01-03T00:00:00.000Z' }),
      card('b', { order: 1, createdAt: '2024-01-02T00:00:00.000Z' }),
    ];
    const positions = layoutClassicGrid(cards);
    expect(positions.a!.x).toBeLessThan(positions.b!.x);
    expect(positions.b!.x).toBeLessThan(positions.c!.x);
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
  });

  it('applies stable scatter so identical runs match and cards still do not overlap', () => {
    const cards = [
      card('p1', { order: 0 }),
      card('p2', { order: 1 }),
      card('p3', { order: 2 }),
      card('p4', { order: 3 }),
      card('p5', { order: 4 }),
    ];
    const first = layoutClassicGrid(cards);
    const second = layoutClassicGrid(cards);
    expect(first).toEqual(second);
    expect(codexLayoutPositionsOverlap(first)).toBe(false);
    // At least one card is nudged off the rigid cell origin.
    const rigidY = Object.values(first).every(
      (pos, index) => Math.abs(pos.y - (40 + Math.floor(index / 4) * CODEX_LAYOUT_CELL_H)) < 0.01,
    );
    expect(rigidY).toBe(false);
  });
});

describe('layoutChronological', () => {
  it('orders by createdAt then packs a non-overlapping grid', () => {
    const cards = [
      card('c', { createdAt: '2024-01-03T00:00:00.000Z' }),
      card('a', { createdAt: '2024-01-01T00:00:00.000Z' }),
      card('b', { createdAt: '2024-01-02T00:00:00.000Z' }),
    ];
    const positions = layoutChronological(cards);
    expect(positions.a!.x).toBeLessThan(positions.b!.x);
    expect(positions.b!.x).toBeLessThan(positions.c!.x);
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
  });

  it('uses layer as secondary sort at the same timestamp', () => {
    const cards = [
      card('sj', { createdAt: '2024-01-01T00:00:00.000Z', layer: 'sjuzhet', order: 0 }),
      card('fa', { createdAt: '2024-01-01T00:00:00.000Z', layer: 'fabula', order: 0 }),
    ];
    const positions = layoutChronological(cards);
    expect(positions.fa!.x).toBeLessThan(positions.sj!.x);
  });
});

describe('collectDocumentCodexTags', () => {
  it('dedupes by tagKey, keeps first label, sorts alphabetically', () => {
    const tags = collectDocumentCodexTags([
      card('a', { tags: ['Zebra', 'Alpha'] }),
      card('b', { tags: ['alpha', 'Beta'] }),
      card('c', { tags: [] }),
    ]);
    expect(tags.map((t) => t.label)).toEqual(['Alpha', 'Beta', 'Zebra']);
  });
});

describe('layoutByTagStacks', () => {
  it('boards primary-tag cards together without overlap (not a single column)', () => {
    const cards = [
      card('u', { tags: [], createdAt: '2024-01-01T00:00:00.000Z' }),
      card('z1', { tags: ['Zebra'], createdAt: '2024-01-02T00:00:00.000Z' }),
      card('a1', { tags: ['Alpha'], createdAt: '2024-01-03T00:00:00.000Z' }),
      card('a2', { tags: ['Alpha', 'Other'], createdAt: '2024-01-04T00:00:00.000Z' }),
      card('a3', { tags: ['Alpha'], createdAt: '2024-01-05T00:00:00.000Z' }),
    ];
    const { absolutePositions: positions, groups } = layoutByTagStacks(cards);
    const alpha = groups.find((g) => g.cardIds.includes('a1'));
    expect(alpha?.cardIds).toEqual(['a1', 'a2', 'a3']);
    // Three Alpha cards use a 2–3 col board, not a single vertical stack.
    expect(new Set([positions.a1!.x, positions.a2!.x, positions.a3!.x]).size).toBeGreaterThan(1);
    expect(groups[groups.length - 1]!.cardIds).toContain('u');
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
    expect(codexLayoutGroupsOverlap(groups)).toBe(false);
  });

  it('places multi-tag cards only in their primary-tag stack', () => {
    const cards = [
      card('alphaPrimary', { tags: ['Alpha', 'Shared'] }),
      card('betaPrimary', { tags: ['Beta', 'Shared'] }),
    ];
    const { groups } = layoutByTagStacks(cards);
    const alphaGroup = groups.find((g) => g.cardIds.includes('alphaPrimary'));
    const betaGroup = groups.find((g) => g.cardIds.includes('betaPrimary'));
    expect(alphaGroup?.cardIds).toEqual(['alphaPrimary']);
    expect(betaGroup?.cardIds).toEqual(['betaPrimary']);
  });

  it('layoutByPrimaryTag returns absolute positions from stacks', () => {
    const cards = [card('a', { tags: ['One'] }), card('b', { tags: ['Two'] })];
    expect(layoutByPrimaryTag(cards)).toEqual(layoutByTagStacks(cards).absolutePositions);
  });

  it('groups by chosen-tag membership with without-tag stack last', () => {
    const cards = [
      card('withShared', { tags: ['Alpha', 'Shared'], createdAt: '2024-01-01T00:00:00.000Z' }),
      card('alsoShared', { tags: ['Shared'], createdAt: '2024-01-02T00:00:00.000Z' }),
      card('without', { tags: ['Beta'], createdAt: '2024-01-03T00:00:00.000Z' }),
    ];
    const { groups, absolutePositions } = layoutByTagStacks(cards, {
      mode: 'tag',
      tagKey: 'shared',
      label: 'Shared',
    });
    expect(groups.map((g) => g.tagKey)).toEqual(['shared', '__without_tag__']);
    expect(groups[0]!.label).toBe('Shared');
    expect(groups[0]!.cardIds).toEqual(['withShared', 'alsoShared']);
    expect(groups[1]!.labelKey).toBe('codex.withoutTagStack');
    expect(groups[1]!.cardIds).toEqual(['without']);
    expect(codexLayoutPositionsOverlap(absolutePositions)).toBe(false);
    expect(codexLayoutGroupsOverlap(groups)).toBe(false);
  });

  it('omits empty chosen-tag or without-tag stacks', () => {
    const allMatch = [card('a', { tags: ['Focus'] }), card('b', { tags: ['Other', 'Focus'] })];
    const onlyMatch = layoutByTagStacks(allMatch, {
      mode: 'tag',
      tagKey: 'focus',
      label: 'Focus',
    });
    expect(onlyMatch.groups.map((g) => g.tagKey)).toEqual(['focus']);

    const noneMatch = layoutByTagStacks([card('x', { tags: ['Other'] })], {
      mode: 'tag',
      tagKey: 'focus',
      label: 'Focus',
    });
    expect(noneMatch.groups.map((g) => g.tagKey)).toEqual(['__without_tag__']);
    expect(noneMatch.groups[0]!.labelKey).toBe('codex.withoutTagStack');
  });
});

describe('layoutByLayerStacks', () => {
  it('boards layer cards in a loose grid with chronological order inside', () => {
    const cards = [
      card('u', { createdAt: '2024-01-01T00:00:00.000Z' }),
      card('s2', { layer: 'sjuzhet', createdAt: '2024-01-03T00:00:00.000Z' }),
      card('f1', { layer: 'fabula', createdAt: '2024-01-02T00:00:00.000Z' }),
      card('f2', { layer: 'fabula', createdAt: '2024-01-04T00:00:00.000Z' }),
      card('f3', { layer: 'fabula', createdAt: '2024-01-05T00:00:00.000Z' }),
    ];
    const { absolutePositions: positions, groups } = layoutByLayerStacks(cards);
    expect(groups.map((g) => g.tagKey)).toEqual(['fabula', 'sjuzhet', 'unset']);
    expect(groups[0]!.labelKey).toBe('codex.layerFabula');
    expect(groups[0]!.cardIds).toEqual(['f1', 'f2', 'f3']);
    expect(groups[2]!.cardIds).toContain('u');
    expect(new Set([positions.f1!.x, positions.f2!.x, positions.f3!.x]).size).toBeGreaterThan(1);
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
    expect(codexLayoutGroupsOverlap(groups)).toBe(false);
  });
});

describe('layoutByRelations', () => {
  it('packs multiple connected components without overlapping AABBs', () => {
    const cards = [card('a1'), card('a2'), card('b1'), card('b2'), card('b3'), card('solo')];
    const relations = [
      { sourceId: 'a1', targetId: 'a2' },
      { sourceId: 'b1', targetId: 'b2' },
      { sourceId: 'b2', targetId: 'b3' },
    ];
    const positions = layoutByRelations(cards, relations);
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
    expect(positions.solo!.y).toBeGreaterThan(positions.a1!.y);
    expect(positions.solo!.y).toBeGreaterThan(positions.b1!.y);
  });

  it('clusters connected cards and packs orphans separately', () => {
    const cards = [
      card('a'),
      card('b'),
      card('c'),
      card('orphan', { createdAt: '2024-02-01T00:00:00.000Z' }),
    ];
    const relations = [
      { sourceId: 'a', targetId: 'b' },
      { sourceId: 'b', targetId: 'c' },
    ];
    const positions = layoutByRelations(cards, relations);
    expect(positions.a!.x).toBeLessThan(positions.b!.x);
    expect(positions.orphan!.y).toBeGreaterThan(positions.a!.y);
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
  });
});

describe('connectedCardComponents', () => {
  it('returns one component for a linked chain', () => {
    expect(
      connectedCardComponents(
        ['a', 'b', 'c'],
        [
          { sourceId: 'a', targetId: 'b' },
          { sourceId: 'b', targetId: 'c' },
        ],
      ).map((g) => g.sort().join(',')),
    ).toEqual(['a,b,c']);
  });
});
