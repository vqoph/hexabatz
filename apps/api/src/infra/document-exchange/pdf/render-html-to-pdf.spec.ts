import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import {
  computeDestinationPageStarts,
  computeSpacedSheetStarts,
  type PdfDomMeasurement,
} from './pdf-measure';
import { paginateMeasuredFlow } from './render-html-to-pdf';

describe('paginateMeasuredFlow', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('uses fixed spacer stride independent of mid-line raw starts', () => {
    const contentHeightPx = 100;
    const measured: PdfDomMeasurement = {
      boxes: [
        {
          pos: 0,
          heightPx: 120,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      lines: [
        [
          { pos: 0, topPx: 0, bottomPx: 18 },
          { pos: 0, topPx: 18, bottomPx: 36 },
          { pos: 0, topPx: 36, bottomPx: 54 },
          { pos: 0, topPx: 54, bottomPx: 72 },
          { pos: 0, topPx: 72, bottomPx: 90 },
          { pos: 0, topPx: 90, bottomPx: 108 },
          { pos: 0, topPx: 108, bottomPx: 120 },
        ],
      ],
    };
    const pagination = paginateMeasuredFlow(measured, contentHeightPx);
    expect(pagination.pageCount).toBeGreaterThan(1);
    const spacedStarts = computeSpacedSheetStarts(pagination.pageCount, contentHeightPx);
    expect(spacedStarts[0]).toBe(0);
    expect(spacedStarts[1]).toBe(contentHeightPx);
    expect(computeDestinationPageStarts(pagination.breaks, contentHeightPx).length).toBeGreaterThan(
      0,
    );
  });

  it('emits a break before each chapter body after title sheets', () => {
    const contentHeightPx = 200;
    const measured: PdfDomMeasurement = {
      boxes: [
        {
          pos: 0,
          heightPx: contentHeightPx,
          spacingBeforePx: 0,
          splittable: false,
          keepWithNext: false,
          occupyFullPage: true,
        },
        { pos: 1, heightPx: 40, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        {
          pos: 2,
          heightPx: contentHeightPx,
          spacingBeforePx: 0,
          splittable: false,
          keepWithNext: false,
          occupyFullPage: true,
        },
        { pos: 3, heightPx: 40, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        {
          pos: 4,
          heightPx: contentHeightPx,
          spacingBeforePx: 0,
          splittable: false,
          keepWithNext: false,
          occupyFullPage: true,
        },
        { pos: 5, heightPx: 40, spacingBeforePx: 0, splittable: true, keepWithNext: false },
      ],
      lines: [
        [],
        [{ pos: 1, topPx: 0, bottomPx: 20 }],
        [],
        [{ pos: 3, topPx: 0, bottomPx: 20 }],
        [],
        [{ pos: 5, topPx: 0, bottomPx: 20 }],
      ],
    };
    const result = paginateMeasuredFlow(measured, contentHeightPx);
    expect(result.pageCount).toBeGreaterThanOrEqual(4);
    for (const bodyPos of [1, 3, 5]) {
      expect(result.breaks.some((b) => b.pos === bodyPos)).toBe(true);
    }
  });

  it('pageCount excludes cover (destination only)', () => {
    const contentHeightPx = 200;
    const measured: PdfDomMeasurement = {
      boxes: [
        {
          pos: 0,
          heightPx: 200,
          spacingBeforePx: 0,
          splittable: false,
          keepWithNext: false,
          occupyFullPage: true,
        },
        {
          pos: 1,
          heightPx: 350,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
      ],
      lines: [
        [],
        Array.from({ length: 18 }, (_, i) => ({
          pos: 1,
          topPx: i * 20,
          bottomPx: Math.min((i + 1) * 20, 350),
        })),
      ],
    };
    const result = paginateMeasuredFlow(measured, contentHeightPx);
    expect(result.pageCount).toBeGreaterThanOrEqual(2);
  });

  it('keeps endnotes with preceding body when they fit (no orphan-only page)', () => {
    const contentHeightPx = 100;
    const measured: PdfDomMeasurement = {
      boxes: [
        {
          pos: 0,
          heightPx: 70,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
        {
          pos: 1,
          heightPx: 15,
          spacingBeforePx: 5,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      lines: [
        [
          { pos: 0, topPx: 0, bottomPx: 18 },
          { pos: 0, topPx: 18, bottomPx: 36 },
          { pos: 0, topPx: 36, bottomPx: 54 },
          { pos: 0, topPx: 54, bottomPx: 70 },
        ],
        [{ pos: 1, topPx: 0, bottomPx: 15 }],
      ],
    };
    const result = paginateMeasuredFlow(measured, contentHeightPx);
    expect(result.pageCount).toBe(1);
    expect(result.breaks).toHaveLength(0);
  });

  it('does not place endnotes alone on a page when body lines remain attachable', () => {
    const contentHeightPx = 100;
    const measured: PdfDomMeasurement = {
      boxes: [
        {
          pos: 0,
          heightPx: 160,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
        {
          pos: 1,
          heightPx: 20,
          spacingBeforePx: 8,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      lines: [
        Array.from({ length: 8 }, (_, i) => ({
          pos: 0,
          topPx: i * 20,
          bottomPx: (i + 1) * 20,
        })),
        [{ pos: 1, topPx: 0, bottomPx: 20 }],
      ],
    };
    const result = paginateMeasuredFlow(measured, contentHeightPx);
    expect(result.pageCount).toBeGreaterThan(1);
    const orphanEndnotesBreak = result.breaks.find(
      (b) => b.kind === 'endnotes' && b.pos === 1 && (b.offsetInBoxPx ?? 0) < 0.5,
    );
    expect(orphanEndnotesBreak).toBeUndefined();
  });
});
