/** Matches `.codex-post-it-node` width in `codex-post-it.css`. */
export const CODEX_POST_IT_W = 300;
/**
 * Layout height budget for a post-it (min-height 132px + room for ~2 tag lines).
 * Used so auto-layout cells do not overlap real cards.
 */
export const CODEX_POST_IT_H = 168;

export const CODEX_LAYOUT_GUTTER_X = 56;
export const CODEX_LAYOUT_GUTTER_Y = 56;

export const CODEX_LAYOUT_CELL_W = CODEX_POST_IT_W + CODEX_LAYOUT_GUTTER_X;
export const CODEX_LAYOUT_CELL_H = CODEX_POST_IT_H + CODEX_LAYOUT_GUTTER_Y;

export const CODEX_LAYOUT_COLS = 4;
export const CODEX_LAYOUT_ORIGIN_X = 40;
export const CODEX_LAYOUT_ORIGIN_Y = 40;

/** Extra vertical gap between band groups (tag / relation clusters). */
export const CODEX_LAYOUT_BAND_GAP = 80;

/** Gap between non-overlapping tag stacks when packed horizontally. */
export const CODEX_LAYOUT_STACK_GAP_X = 64;
export const CODEX_LAYOUT_STACK_GAP_Y = 64;

/** Inset for React Flow tag group nodes around stacked cards. */
export const CODEX_TAG_GROUP_PADDING = 20;
export const CODEX_TAG_GROUP_HEADER_H = 32;

/** Max canvas width before tag stacks wrap to the next row. */
export const CODEX_TAG_STACK_ROW_MAX_W = 1680;

/**
 * Max absolute jitter (px) for pêle-mêle packing. Must stay under half the gutter
 * so neighboring post-its never overlap.
 */
export const CODEX_LAYOUT_SCATTER_MAX = 16;

/** Preferred columns inside a tag/layer group (compact board, not a single column). */
export const CODEX_GROUP_STACK_COLS = 3;

export type CodexLayoutPosition = { x: number; y: number };

/** Deterministic micro-offset from an id (stable across runs). */
export function layoutScatterOffset(id: string): { dx: number; dy: number } {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const ux = (hash >>> 0) % 1000;
  const uy = ((hash >>> 10) >>> 0) % 1000;
  const dx = (ux / 999) * 2 * CODEX_LAYOUT_SCATTER_MAX - CODEX_LAYOUT_SCATTER_MAX;
  const dy = (uy / 999) * 2 * CODEX_LAYOUT_SCATTER_MAX - CODEX_LAYOUT_SCATTER_MAX;
  return { dx, dy };
}

/** How many columns a group board should use for `count` cards. */
export function groupStackColumnCount(count: number, maxCols = CODEX_GROUP_STACK_COLS): number {
  if (count <= 1) return 1;
  return Math.min(maxCols, count);
}

/** Grid position for organized (post-it) canvas from sort index. */
export function organizedGridPosition(index: number): CodexLayoutPosition {
  const col = index % CODEX_LAYOUT_COLS;
  const row = Math.floor(index / CODEX_LAYOUT_COLS);
  return {
    x: CODEX_LAYOUT_ORIGIN_X + col * CODEX_LAYOUT_CELL_W,
    y: CODEX_LAYOUT_ORIGIN_Y + row * CODEX_LAYOUT_CELL_H,
  };
}

export function organizedGridPositions(cardIds: string[]): Record<string, CodexLayoutPosition> {
  const positions: Record<string, CodexLayoutPosition> = {};
  cardIds.forEach((id, index) => {
    positions[id] = organizedGridPosition(index);
  });
  return positions;
}

export type PackIdsInGridOptions = {
  cols?: number;
  originX?: number;
  originY?: number;
  cellW?: number;
  cellH?: number;
  /**
   * When true (default), nudge each card with a stable id-based offset and a light
   * brick stagger on odd rows — less rigid “pinned post-it” look without overlaps.
   */
  scatter?: boolean;
};

/** Pack ids into a grid starting at an origin (non-overlapping cells). */
export function packIdsInGrid(
  cardIds: readonly string[],
  options?: PackIdsInGridOptions,
): Record<string, CodexLayoutPosition> {
  const cols = options?.cols ?? CODEX_LAYOUT_COLS;
  const originX = options?.originX ?? CODEX_LAYOUT_ORIGIN_X;
  const originY = options?.originY ?? CODEX_LAYOUT_ORIGIN_Y;
  const cellW = options?.cellW ?? CODEX_LAYOUT_CELL_W;
  const cellH = options?.cellH ?? CODEX_LAYOUT_CELL_H;
  const scatter = options?.scatter ?? true;
  const positions: Record<string, CodexLayoutPosition> = {};
  cardIds.forEach((id, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    let x = originX + col * cellW;
    let y = originY + row * cellH;
    if (scatter) {
      // Mild brick offset on odd rows for a less rigid board.
      if (row % 2 === 1) x += CODEX_LAYOUT_SCATTER_MAX * 0.75;
      const { dx, dy } = layoutScatterOffset(id);
      x += dx;
      y += dy;
    }
    positions[id] = { x, y };
  });
  return positions;
}
