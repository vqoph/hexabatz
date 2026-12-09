import type { docs_v1 } from 'googleapis';
import type { ExchangeDocument } from '@/app/document-exchange';
import type { ResolvedExportLayout } from '@/infra/document-exchange/export-layout';
import {
  buildGoogleBodyFromExchange,
  type BuiltGoogleBody,
  type GoogleFootnoteMarker,
} from './exchange-to-google-body';
import { buildDocumentStyleRequest, buildTypographyStyleRequests } from './google-layout-style';

/**
 * Build Docs `batchUpdate` requests that replace body content with a structured
 * IR write: HEADING_1 chapters + footnote markers (createFootnote applied next).
 *
 * Footnote *bodies* are filled in a second batch after createFootnote replies
 * provide footnote IDs — see {@link buildFootnoteFillRequests}.
 */
export function buildStructuredWriteRequests(
  exchange: ExchangeDocument,
  options: { clearEndIndex?: number; layout?: ResolvedExportLayout } = {},
): { requests: docs_v1.Schema$Request[]; built: BuiltGoogleBody } {
  const built = buildGoogleBodyFromExchange(exchange);
  const requests: docs_v1.Schema$Request[] = [];

  // Page trim size + margins are document-level and index-independent, so set
  // them first — they render in the Docs UI as soon as the body write lands.
  if (options.layout) {
    requests.push(buildDocumentStyleRequest(options.layout));
  }

  const clearEnd = options.clearEndIndex;
  if (clearEnd !== undefined && clearEnd > 2) {
    requests.push({
      deleteContentRange: {
        range: { startIndex: 1, endIndex: clearEnd - 1 },
      },
    });
  }

  if (built.text.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: built.text,
      },
    });
  }

  for (const heading of built.headings) {
    // Style through the trailing newline so the whole paragraph is HEADING_1.
    requests.push({
      updateParagraphStyle: {
        range: {
          startIndex: 1 + heading.start,
          endIndex: 1 + heading.end + 1,
        },
        paragraphStyle: { namedStyleType: 'HEADING_1' },
        fields: 'namedStyleType',
      },
    });
  }

  // Apply default body font/size + heading sizes while `[1, 1 + text.length)`
  // is still valid (before footnote marker edits shift indices).
  if (options.layout && built.text.length > 0) {
    requests.push(
      ...buildTypographyStyleRequests(options.layout, {
        textLength: built.text.length,
        headings: built.headings,
      }),
    );
  }

  // Replace markers from end → start so UTF-16 indices stay valid.
  const sorted = [...built.footnotes].sort((a, b) => b.start - a.start);
  for (const fn of sorted) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1 + fn.start,
          endIndex: 1 + fn.end,
        },
      },
    });
    requests.push({
      createFootnote: {
        location: { index: 1 + fn.start },
      },
    });
  }

  return { requests, built: { ...built, footnotes: sorted } };
}

/**
 * After a structured write batch, map createFootnote replies to insertText
 * requests that fill each footnote segment.
 *
 * `markersInRequestOrder` must match the createFootnote request order (end→start).
 */
export function buildFootnoteFillRequests(
  replies: docs_v1.Schema$Response[] | undefined,
  markersInRequestOrder: GoogleFootnoteMarker[],
): docs_v1.Schema$Request[] {
  const requests: docs_v1.Schema$Request[] = [];
  let markerIndex = 0;

  for (const reply of replies ?? []) {
    const footnoteId = reply.createFootnote?.footnoteId;
    if (!footnoteId) continue;
    const marker = markersInRequestOrder[markerIndex];
    markerIndex += 1;
    if (!marker || marker.body.length === 0) continue;
    requests.push({
      insertText: {
        location: { segmentId: footnoteId, index: 1 },
        text: marker.body,
      },
    });
  }

  return requests;
}
