import { beforeAll, describe, expect, it } from 'vitest';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { layoutByLayerStacks, layoutByTagStacks } from './codex-auto-layout';
import { mergeCodexCardNodesWithTagStacks } from './codex-flow-groups';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

const base = { order: 0, tags: [] as string[] };

function card(
  id: string,
  overrides: Partial<{ createdAt: string; layer: 'fabula' | 'sjuzhet'; tags: string[] }> = {},
) {
  return {
    id,
    createdAt: overrides.createdAt ?? '2024-01-01T00:00:00.000Z',
    order: base.order,
    layer: overrides.layer,
    tags: overrides.tags ?? base.tags,
  };
}

describe('mergeCodexCardNodesWithTagStacks', () => {
  it('inserts group nodes before children and uses relative positions', () => {
    const cards = [
      card('f1', { layer: 'fabula' }),
      card('f2', { layer: 'fabula' }),
      card('s1', { layer: 'sjuzhet' }),
    ];
    const { absolutePositions, groups } = layoutByLayerStacks(cards);

    const baseCardNodes = cards.map((c) => ({
      id: c.id,
      type: 'codexPostIt',
      position: absolutePositions[c.id]!,
      data: {},
    }));

    const merged = mergeCodexCardNodesWithTagStacks(baseCardNodes, groups);
    const groupNodes = merged.filter((n) => n.type === 'codexGroup');
    const postIts = merged.filter((n) => n.type === 'codexPostIt');

    expect(groupNodes).toHaveLength(2);
    expect(merged.indexOf(groupNodes[0]!)).toBeLessThan(merged.indexOf(postIts[0]!));

    for (const node of postIts) {
      const group = groups.find((g) => g.cardIds.includes(node.id));
      expect(group).toBeDefined();
      expect(node.parentId).toBe(group!.id);
      expect(node.extent).toBe('parent');
      const abs = absolutePositions[node.id]!;
      expect(node.position).toEqual({
        x: abs.x - group!.position.x,
        y: abs.y - group!.position.y,
      });
    }
  });

  it('parents tag-stack cards under group nodes for primary layout', () => {
    const cards = [
      card('a1', { tags: ['Alpha'] }),
      card('a2', { tags: ['Alpha'] }),
      card('b1', { tags: ['Beta'] }),
    ];
    const { absolutePositions, groups } = layoutByTagStacks(cards);
    const baseCardNodes = cards.map((c) => ({
      id: c.id,
      type: 'codexPostIt',
      position: absolutePositions[c.id]!,
      data: {},
    }));
    const merged = mergeCodexCardNodesWithTagStacks(baseCardNodes, groups);
    expect(merged.filter((n) => n.type === 'codexGroup')).toHaveLength(2);
    for (const node of merged.filter((n) => n.type === 'codexPostIt')) {
      expect(node.parentId).toMatch(/^codex-tag-group:/);
    }
  });
});
