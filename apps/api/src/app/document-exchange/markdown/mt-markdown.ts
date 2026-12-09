import type {
  ExchangeChapter,
  ExchangeDocument,
  ExchangeNote,
  MtDocument,
} from '../exchange-document';
import {
  formatChapterMarker,
  normalizeBodyNewlines,
  parseChapterMarkerTitle,
} from './markdown-utils';

const DEFAULT_NOTE_TIMESTAMP = '1970-01-01T00:00:00.000Z';

/**
 * Convert Hexabatz `content.md` + notes into the exchange IR.
 *
 * Splits the body on chapter markers; content before the first marker becomes
 * a preamble chapter with `title: null`.
 */
export function toExchange(mt: MtDocument): ExchangeDocument {
  const chapters = splitChapters(mt.body);
  return {
    meta: {
      ...(mt.title !== undefined ? { title: mt.title } : {}),
      ...(mt.author !== undefined ? { author: mt.author } : {}),
      ...(mt.language !== undefined ? { language: mt.language } : {}),
      ...(mt.typography !== undefined ? { typography: mt.typography } : {}),
      ...(mt.pageLayout !== undefined ? { pageLayout: mt.pageLayout } : {}),
      ...(mt.editorAddons !== undefined ? { editorAddons: mt.editorAddons } : {}),
      ...(mt.documentType !== undefined ? { documentType: mt.documentType } : {}),
    },
    chapters,
    notes: mt.notes.map(cloneNote),
  };
}

/**
 * Convert exchange IR back to Hexabatz `content.md` + notes.
 *
 * Chapter markers are re-emitted in canonical form. Note timestamps missing on
 * the IR are filled with a stable epoch placeholder.
 */
export function fromExchange(doc: ExchangeDocument): MtDocument {
  const body = joinChapters(doc.chapters);
  const notes: ExchangeNote[] = doc.notes.map((note) => ({
    ...cloneNote(note),
    createdAt: note.createdAt ?? DEFAULT_NOTE_TIMESTAMP,
    updatedAt: note.updatedAt ?? DEFAULT_NOTE_TIMESTAMP,
  }));
  return {
    ...(doc.meta.title !== undefined ? { title: doc.meta.title } : {}),
    ...(doc.meta.author !== undefined ? { author: doc.meta.author } : {}),
    ...(doc.meta.language !== undefined ? { language: doc.meta.language } : {}),
    ...(doc.meta.typography !== undefined ? { typography: doc.meta.typography } : {}),
    ...(doc.meta.pageLayout !== undefined ? { pageLayout: doc.meta.pageLayout } : {}),
    ...(doc.meta.editorAddons !== undefined ? { editorAddons: doc.meta.editorAddons } : {}),
    ...(doc.meta.documentType !== undefined ? { documentType: doc.meta.documentType } : {}),
    body,
    notes,
  };
}

function cloneNote(note: ExchangeNote): ExchangeNote {
  return {
    id: note.id,
    body: note.body,
    ...(note.createdAt !== undefined ? { createdAt: note.createdAt } : {}),
    ...(note.updatedAt !== undefined ? { updatedAt: note.updatedAt } : {}),
  };
}

function splitChapters(body: string): ExchangeChapter[] {
  const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  // Drop a single trailing empty line produced by a final `\n` so chapter
  // markdown does not accumulate an extra blank on round-trip.
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  const chapters: ExchangeChapter[] = [];
  let currentTitle: string | null = null;
  let currentLines: string[] = [];

  const flush = () => {
    const markdown = trimChapterMarkdown(currentLines.join('\n'));
    if (currentTitle === null && markdown.length === 0 && chapters.length === 0) {
      // Defer empty preamble until we know whether the doc starts with a marker.
      return;
    }
    chapters.push({ title: currentTitle, markdown });
    currentLines = [];
  };

  let sawMarker = false;
  for (const line of lines) {
    const title = parseChapterMarkerTitle(line);
    if (title !== null) {
      flush();
      currentTitle = title;
      sawMarker = true;
      continue;
    }
    currentLines.push(line);
  }
  flush();

  if (!sawMarker && chapters.length === 0) {
    return [{ title: null, markdown: trimChapterMarkdown(normalized.replace(/\n$/, '')) }];
  }

  // Document that starts with a chapter marker: no empty preamble.
  if (
    chapters.length > 0 &&
    chapters[0]?.title === null &&
    chapters[0].markdown.length === 0 &&
    chapters.some((c) => c.title !== null)
  ) {
    return chapters.slice(1);
  }

  return chapters;
}

function joinChapters(chapters: ExchangeChapter[]): string {
  if (chapters.length === 0) return '';

  const parts: string[] = [];
  for (const chapter of chapters) {
    if (chapter.title !== null) {
      parts.push(formatChapterMarker(chapter.title));
    }
    const md = chapter.markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (md.length > 0) {
      parts.push(md.replace(/\n$/, ''));
    }
  }

  return normalizeBodyNewlines(parts.join('\n\n'));
}

function trimChapterMarkdown(markdown: string): string {
  // Strip at most one leading/trailing blank line introduced by marker spacing.
  return markdown.replace(/^\n/, '').replace(/\n$/, '');
}
