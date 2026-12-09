import { describe, expect, it } from 'vitest';
import { codexLayoutPositionsOverlap } from './codex-auto-layout';
import {
  CODEX_GROUP_STACK_COLS,
  CODEX_LAYOUT_CELL_H,
  CODEX_LAYOUT_CELL_W,
  CODEX_LAYOUT_COLS,
  CODEX_LAYOUT_ORIGIN_X,
  CODEX_LAYOUT_ORIGIN_Y,
  CODEX_LAYOUT_SCATTER_MAX,
  CODEX_POST_IT_H,
  CODEX_POST_IT_W,
  groupStackColumnCount,
  layoutScatterOffset,
  organizedGridPosition,
  organizedGridPositions,
  packIdsInGrid,
} from './codex-organized-layout';

describe('groupStackColumnCount', () => {
  it('returns 1 for empty or single-card groups', () => {
    expect(groupStackColumnCount(0)).toBe(1);
    expect(groupStackColumnCount(1)).toBe(1);
  });

  it('caps at CODEX_GROUP_STACK_COLS by default', () => {
    expect(groupStackColumnCount(2)).toBe(2);
    expect(groupStackColumnCount(3)).toBe(CODEX_GROUP_STACK_COLS);
    expect(groupStackColumnCount(10)).toBe(CODEX_GROUP_STACK_COLS);
  });

  it('respects a custom maxCols', () => {
    expect(groupStackColumnCount(5, 2)).toBe(2);
    expect(groupStackColumnCount(5, 4)).toBe(4);
  });
});

describe('layoutScatterOffset', () => {
  it('is deterministic for the same id', () => {
    expect(layoutScatterOffset('card-a')).toEqual(layoutScatterOffset('card-a'));
  });

  it('stays within ±CODEX_LAYOUT_SCATTER_MAX', () => {
    for (const id of ['a', 'b', 'card-1', 'uuid-long-id-xyz']) {
      const { dx, dy } = layoutScatterOffset(id);
      expect(Math.abs(dx)).toBeLessThanOrEqual(CODEX_LAYOUT_SCATTER_MAX);
      expect(Math.abs(dy)).toBeLessThanOrEqual(CODEX_LAYOUT_SCATTER_MAX);
    }
  });

  it('usually differs across distinct ids', () => {
    expect(layoutScatterOffset('alpha')).not.toEqual(layoutScatterOffset('beta'));
  });
});

describe('organizedGridPosition', () => {
  it('places index 0 at the layout origin', () => {
    expect(organizedGridPosition(0)).toEqual({
      x: CODEX_LAYOUT_ORIGIN_X,
      y: CODEX_LAYOUT_ORIGIN_Y,
    });
  });

  it('advances columns then wraps to the next row', () => {
    expect(organizedGridPosition(1)).toEqual({
      x: CODEX_LAYOUT_ORIGIN_X + CODEX_LAYOUT_CELL_W,
      y: CODEX_LAYOUT_ORIGIN_Y,
    });
    expect(organizedGridPosition(CODEX_LAYOUT_COLS)).toEqual({
      x: CODEX_LAYOUT_ORIGIN_X,
      y: CODEX_LAYOUT_ORIGIN_Y + CODEX_LAYOUT_CELL_H,
    });
  });

  it('uses cell size that fits post-it plus gutter', () => {
    expect(CODEX_LAYOUT_CELL_W).toBeGreaterThanOrEqual(CODEX_POST_IT_W);
    expect(CODEX_LAYOUT_CELL_H).toBeGreaterThanOrEqual(CODEX_POST_IT_H);
  });
});

describe('organizedGridPositions', () => {
  it('returns an empty map for no cards', () => {
    expect(organizedGridPositions([])).toEqual({});
  });

  it('maps each id to its sort-index grid cell without scatter', () => {
    const positions = organizedGridPositions(['a', 'b', 'c']);
    expect(positions).toEqual({
      a: organizedGridPosition(0),
      b: organizedGridPosition(1),
      c: organizedGridPosition(2),
    });
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
  });
});

describe('packIdsInGrid', () => {
  it('returns an empty map for no cards', () => {
    expect(packIdsInGrid([])).toEqual({});
  });

  it('packs without scatter onto rigid cell origins', () => {
    const positions = packIdsInGrid(['a', 'b', 'c', 'd', 'e'], { scatter: false });
    expect(positions.a).toEqual({ x: CODEX_LAYOUT_ORIGIN_X, y: CODEX_LAYOUT_ORIGIN_Y });
    expect(positions.b).toEqual({
      x: CODEX_LAYOUT_ORIGIN_X + CODEX_LAYOUT_CELL_W,
      y: CODEX_LAYOUT_ORIGIN_Y,
    });
    expect(positions.e).toEqual({
      x: CODEX_LAYOUT_ORIGIN_X,
      y: CODEX_LAYOUT_ORIGIN_Y + CODEX_LAYOUT_CELL_H,
    });
    expect(codexLayoutPositionsOverlap(positions)).toBe(false);
  });

  it('respects custom cols, origin, and cell size', () => {
    const positions = packIdsInGrid(['a', 'b', 'c'], {
      cols: 2,
      originX: 10,
      originY: 20,
      cellW: 100,
      cellH: 50,
      scatter: false,
    });
    expect(positions).toEqual({
      a: { x: 10, y: 20 },
      b: { x: 110, y: 20 },
      c: { x: 10, y: 70 },
    });
  });

  it('applies stable scatter by default without overlapping cards', () => {
    const ids = ['p1', 'p2', 'p3', 'p4', 'p5'];
    const first = packIdsInGrid(ids);
    const second = packIdsInGrid(ids);
    expect(first).toEqual(second);
    expect(codexLayoutPositionsOverlap(first)).toBe(false);

    const rigid = packIdsInGrid(ids, { scatter: false });
    const nudged = ids.some((id) => first[id]!.x !== rigid[id]!.x || first[id]!.y !== rigid[id]!.y);
    expect(nudged).toBe(true);
  });

  it('adds a brick stagger on odd rows when scatter is on', () => {
    const positions = packIdsInGrid(['r0', 'r1', 'r2', 'r3', 'r4'], { scatter: true });
    const rigidOdd = packIdsInGrid(['r0', 'r1', 'r2', 'r3', 'r4'], { scatter: false });
    // Index 4 is col 0 on row 1 — brick offset should push x beyond scatter alone vs rigid.
    const brickOnly = CODEX_LAYOUT_SCATTER_MAX * 0.75;
    const { dx } = layoutScatterOffset('r4');
    expect(positions.r4!.x).toBeCloseTo(rigidOdd.r4!.x + brickOnly + dx, 5);
  });
});
