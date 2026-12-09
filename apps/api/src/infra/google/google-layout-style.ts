import type { docs_v1 } from 'googleapis';
import type { ResolvedExportLayout } from '@/infra/document-exchange/export-layout';
import type { GoogleHeadingRange } from './exchange-to-google-body';

/**
 * Google Docs `documentStyle` + text-style requests derived from Hexabatz
 * page layout + typography.
 *
 * Google Docs can only express what its own model supports:
 * - Page trim size + page margins map exactly onto {@link docs_v1.Schema$DocumentStyle}
 *   (`pageSize` + `marginTop/Bottom/Left/Right`, all in points).
 * - The default body font + size map onto a `weightedFontFamily` / `fontSize`
 *   text style applied across the inserted body range.
 * - Heading sizes derive from the Hexabatz heading scale (best-effort).
 *
 * Line height, indentation model, folios, and exact metrics are intentionally
 * not expressed here — Docs re-flows content and cannot mirror the destination
 * pagination. Those fields still round-trip through Drive `appProperties`.
 */

/** 1mm expressed in PostScript points (Google Docs uses PT dimensions). */
const PT_PER_MM = 72 / 25.4;

/** Round to 2 decimals — enough precision for Docs, avoids float noise. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function mmToPt(mm: number): number {
  return round2(mm * PT_PER_MM);
}

function ptDimension(magnitude: number): docs_v1.Schema$Dimension {
  return { magnitude, unit: 'PT' };
}

/**
 * `updateDocumentStyle` request setting page trim size + margins.
 *
 * `pageSize` + margins only render when the document is in PAGES mode (the
 * default for API-created docs); PAGELESS docs ignore them.
 */
export function buildDocumentStyleRequest(layout: ResolvedExportLayout): docs_v1.Schema$Request {
  const { geometry } = layout;
  return {
    updateDocumentStyle: {
      documentStyle: {
        pageSize: {
          width: ptDimension(mmToPt(geometry.widthMm)),
          height: ptDimension(mmToPt(geometry.heightMm)),
        },
        marginTop: ptDimension(mmToPt(geometry.marginTopMm)),
        marginBottom: ptDimension(mmToPt(geometry.marginBottomMm)),
        marginLeft: ptDimension(mmToPt(geometry.marginLeftMm)),
        marginRight: ptDimension(mmToPt(geometry.marginRightMm)),
      },
      fields: 'pageSize,marginTop,marginBottom,marginLeft,marginRight',
    },
  };
}

/**
 * `updateTextStyle` requests applying the default body font + size across the
 * inserted body, then heading font sizes (best-effort, from the MT scale).
 *
 * The body range covers the whole insert (`[1, 1 + textLength)`); headings then
 * get a larger `fontSize` on top. Font family is set once on the body range and
 * inherited by headings, so `weight: 400` combined with the HEADING_1 named
 * style still renders bold per the Docs weight-resolution rules.
 *
 * Must be emitted *after* `insertText` and *before* footnote marker edits so the
 * `[1, 1 + textLength)` indices are still valid.
 */
export function buildTypographyStyleRequests(
  layout: ResolvedExportLayout,
  body: { textLength: number; headings: readonly GoogleHeadingRange[] },
): docs_v1.Schema$Request[] {
  const { textLength, headings } = body;
  if (textLength <= 0) return [];

  const { fontFamilyName, pageTypography } = layout;
  const { bodySizePt, h1Scale } = pageTypography;

  const requests: docs_v1.Schema$Request[] = [
    {
      updateTextStyle: {
        range: { startIndex: 1, endIndex: 1 + textLength },
        textStyle: {
          weightedFontFamily: { fontFamily: fontFamilyName, weight: 400 },
          fontSize: ptDimension(round2(bodySizePt)),
        },
        fields: 'weightedFontFamily,fontSize',
      },
    },
  ];

  const headingSizePt = round2(bodySizePt * h1Scale);
  for (const heading of headings) {
    if (heading.end <= heading.start) continue;
    requests.push({
      updateTextStyle: {
        range: { startIndex: 1 + heading.start, endIndex: 1 + heading.end },
        textStyle: { fontSize: ptDimension(headingSizePt) },
        fields: 'fontSize',
      },
    });
  }

  return requests;
}
