import type { ResolvedExportLayout } from '@/infra/document-exchange/export-layout';
import {
  buildDocumentStyleRequest,
  buildTypographyStyleRequests,
  mmToPt,
} from './google-layout-style';

/** A4 + Inter fixture (matches core `resolveExportLayout({ preset: 'a4', typography: 'inter' })`). */
function a4InterLayout(): ResolvedExportLayout {
  return {
    pageLayout: { preset: 'a4' },
    typographyId: 'inter',
    geometry: {
      widthMm: 210,
      heightMm: 297,
      marginTopMm: 18,
      marginBottomMm: 18,
      marginLeftMm: 16,
      marginRightMm: 16,
      contentWidthMm: 178,
      contentHeightMm: 261,
    },
    pageTypography: {
      bodySizePt: 11,
      lineHeight: 1.5,
      h1Scale: 1.8,
      h2Scale: 1.4,
      h3Scale: 1.2,
    },
    fontFamilyCss: `'Inter', system-ui, sans-serif`,
    fontFamilyName: 'Inter',
  };
}

describe('mmToPt', () => {
  it('converts millimetres to points (1mm = 72/25.4 pt)', () => {
    expect(mmToPt(25.4)).toBe(72);
    expect(mmToPt(210)).toBe(595.28);
    expect(mmToPt(0)).toBe(0);
  });
});

describe('buildDocumentStyleRequest', () => {
  it('maps geometry to a PAGES-mode documentStyle in PT with a field mask', () => {
    const req = buildDocumentStyleRequest(a4InterLayout());
    const style = req.updateDocumentStyle;

    expect(style?.fields).toBe('pageSize,marginTop,marginBottom,marginLeft,marginRight');
    expect(style?.documentStyle?.pageSize).toEqual({
      width: { magnitude: mmToPt(210), unit: 'PT' },
      height: { magnitude: mmToPt(297), unit: 'PT' },
    });
    expect(style?.documentStyle?.marginTop).toEqual({ magnitude: mmToPt(18), unit: 'PT' });
    expect(style?.documentStyle?.marginLeft).toEqual({ magnitude: mmToPt(16), unit: 'PT' });
    expect(style?.documentStyle?.marginRight).toEqual({ magnitude: mmToPt(16), unit: 'PT' });
    expect(style?.documentStyle?.marginBottom).toEqual({ magnitude: mmToPt(18), unit: 'PT' });
  });
});

describe('buildTypographyStyleRequests', () => {
  it('sets body font family + size across the insert, then heading sizes', () => {
    const requests = buildTypographyStyleRequests(a4InterLayout(), {
      textLength: 100,
      headings: [
        { start: 0, end: 9 },
        { start: 20, end: 30 },
      ],
    });

    // First request: body font family + size across [1, 1 + textLength).
    expect(requests[0]?.updateTextStyle).toEqual({
      range: { startIndex: 1, endIndex: 101 },
      textStyle: {
        weightedFontFamily: { fontFamily: 'Inter', weight: 400 },
        fontSize: { magnitude: 11, unit: 'PT' },
      },
      fields: 'weightedFontFamily,fontSize',
    });

    // One heading fontSize request per heading (bodySize * h1Scale = 11 * 1.8 = 19.8).
    const headingReqs = requests.slice(1);
    expect(headingReqs).toHaveLength(2);
    expect(headingReqs[0]?.updateTextStyle).toEqual({
      range: { startIndex: 1, endIndex: 10 },
      textStyle: { fontSize: { magnitude: 19.8, unit: 'PT' } },
      fields: 'fontSize',
    });
    expect(headingReqs[1]?.updateTextStyle?.range).toEqual({ startIndex: 21, endIndex: 31 });
  });

  it('emits nothing for empty body and skips zero-length headings', () => {
    expect(buildTypographyStyleRequests(a4InterLayout(), { textLength: 0, headings: [] })).toEqual(
      [],
    );

    const requests = buildTypographyStyleRequests(a4InterLayout(), {
      textLength: 50,
      headings: [{ start: 5, end: 5 }],
    });
    expect(requests).toHaveLength(1);
    expect(requests[0]?.updateTextStyle?.fields).toBe('weightedFontFamily,fontSize');
  });
});
