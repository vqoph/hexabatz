import type { docs_v1 } from 'googleapis';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { publicationWithNotes, publicationWithNotesIds, toExchange } from '@/app/document-exchange';
import { buildFootnoteFillRequests, buildStructuredWriteRequests } from './google-structured-write';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('buildStructuredWriteRequests', () => {
  it('clears, inserts text, styles headings, and creates footnotes end→start', () => {
    const ir = toExchange(publicationWithNotes);
    const { requests, built } = buildStructuredWriteRequests(ir, { clearEndIndex: 40 });

    expect(requests[0]?.deleteContentRange?.range).toEqual({
      startIndex: 1,
      endIndex: 39,
    });
    expect(requests.some((r) => r.insertText?.text?.includes('Departure'))).toBe(true);
    expect(requests.filter((r) => r.updateParagraphStyle).length).toBe(2);
    expect(requests.filter((r) => r.createFootnote).length).toBe(2);
    expect(built.footnotes[0]?.noteId).toBe(publicationWithNotesIds.citedClara);
  });

  it('prepends documentStyle + typography requests when a layout is provided', () => {
    const ir = toExchange(publicationWithNotes);
    const layout = {
      pageLayout: { preset: 'a4' as const },
      typographyId: 'inter' as const,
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
      fontFamilyCss: `'Inter', sans-serif`,
      fontFamilyName: 'Inter',
    };
    const { requests } = buildStructuredWriteRequests(ir, { clearEndIndex: 40, layout });

    expect(requests[0]?.updateDocumentStyle?.documentStyle?.pageSize?.width).toEqual({
      magnitude: 595.28,
      unit: 'PT',
    });

    const bodyStyle = requests.find(
      (r) => r.updateTextStyle?.fields === 'weightedFontFamily,fontSize',
    );
    expect(bodyStyle?.updateTextStyle?.textStyle?.weightedFontFamily?.fontFamily).toBe('Inter');
    expect(bodyStyle?.updateTextStyle?.range?.startIndex).toBe(1);

    const headingSizeReqs = requests.filter((r) => r.updateTextStyle?.fields === 'fontSize');
    expect(headingSizeReqs).toHaveLength(2);
    expect(headingSizeReqs[0]?.updateTextStyle?.textStyle?.fontSize).toEqual({
      magnitude: 19.8,
      unit: 'PT',
    });
  });

  it('omits style requests when no layout is provided (backward compatible)', () => {
    const ir = toExchange(publicationWithNotes);
    const { requests } = buildStructuredWriteRequests(ir, { clearEndIndex: 40 });
    expect(requests.some((r) => r.updateDocumentStyle)).toBe(false);
    expect(requests.some((r) => r.updateTextStyle)).toBe(false);
  });

  it('builds footnote fill requests from createFootnote replies', () => {
    const markers = [
      {
        noteId: 'a',
        start: 0,
        end: 1,
        body: 'Alpha',
      },
      {
        noteId: 'b',
        start: 2,
        end: 3,
        body: 'Beta',
      },
    ];
    const replies: docs_v1.Schema$Response[] = [
      {},
      { createFootnote: { footnoteId: 'fn-a' } },
      { createFootnote: { footnoteId: 'fn-b' } },
    ];
    const fill = buildFootnoteFillRequests(replies, markers);
    expect(fill).toEqual([
      {
        insertText: {
          location: { segmentId: 'fn-a', index: 1 },
          text: 'Alpha',
        },
      },
      {
        insertText: {
          location: { segmentId: 'fn-b', index: 1 },
          text: 'Beta',
        },
      },
    ]);
  });
});
