import type { ExchangeDocument, ExchangeNote } from '@/app/document-exchange';
import { findNoteLinks } from '@/app/document-exchange';

/** Marker embedded in body text before createFootnote replaces it. */
export const FOOTNOTE_MARKER = (noteId: string): string => `{{FN:${noteId}}}`;

export type GoogleHeadingRange = {
  /** Inclusive start offset within {@link BuiltGoogleBody.text} (UTF-16). */
  start: number;
  /** Exclusive end offset of the heading title (excludes trailing newline). */
  end: number;
};

export type GoogleFootnoteMarker = {
  noteId: string;
  start: number;
  end: number;
  body: string;
};

/**
 * Plain-text Google Docs body derived from exchange IR.
 *
 * Chapter titles become consecutive heading paragraphs (styled HEADING_1 by the
 * adapter). Note citations become {@link FOOTNOTE_MARKER} placeholders.
 * Notes without a body citation are omitted.
 */
export type BuiltGoogleBody = {
  text: string;
  headings: GoogleHeadingRange[];
  footnotes: GoogleFootnoteMarker[];
};

/**
 * Build insertable Google Docs body text + heading/footnote metadata from IR.
 */
export function buildGoogleBodyFromExchange(doc: ExchangeDocument): BuiltGoogleBody {
  const notesById = new Map(doc.notes.map((n) => [n.id, n]));

  const parts: string[] = [];
  const headings: GoogleHeadingRange[] = [];
  const footnotes: GoogleFootnoteMarker[] = [];
  let offset = 0;

  const append = (chunk: string) => {
    parts.push(chunk);
    offset += chunk.length;
  };

  for (let i = 0; i < doc.chapters.length; i += 1) {
    const chapter = doc.chapters[i]!;
    if (i > 0) {
      append('\n');
    }

    if (chapter.title !== null) {
      const title = chapter.title;
      headings.push({ start: offset, end: offset + title.length });
      append(`${title}\n`);
    }

    const { text, markers } = replaceNoteLinksWithMarkers(chapter.markdown, notesById);
    for (const marker of markers) {
      footnotes.push({
        noteId: marker.noteId,
        start: offset + marker.start,
        end: offset + marker.end,
        body: marker.body,
      });
    }
    append(text);
  }

  return {
    text: parts.join(''),
    headings,
    footnotes,
  };
}

type LocalMarker = {
  noteId: string;
  start: number;
  end: number;
  body: string;
};

function replaceNoteLinksWithMarkers(
  markdown: string,
  notesById: Map<string, ExchangeNote>,
): { text: string; markers: LocalMarker[] } {
  const links = findNoteLinks(markdown);
  if (links.length === 0) {
    return { text: markdown, markers: [] };
  }

  let out = '';
  let last = 0;
  const markers: LocalMarker[] = [];

  for (const link of links) {
    out += markdown.slice(last, link.start);
    const marker = FOOTNOTE_MARKER(link.noteId);
    const note = notesById.get(link.noteId);
    markers.push({
      noteId: link.noteId,
      start: out.length,
      end: out.length + marker.length,
      body: note?.body ?? '',
    });
    out += marker;
    last = link.end;
  }
  out += markdown.slice(last);
  return { text: out, markers };
}
