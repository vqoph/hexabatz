import { randomUUID } from 'crypto';
import type { docs_v1 } from 'googleapis';
import type { ExchangeChapter, ExchangeDocument, ExchangeNote } from '@/app/document-exchange';
import { formatNoteLink } from '@/app/document-exchange';

export type GoogleDocImportOptions = {
  /** Factory for new note UUIDs on import (defaults to `crypto.randomUUID`). */
  createNoteId?: () => string;
  /** Fixed timestamp for imported notes (defaults to now ISO). */
  now?: () => string;
  /** Document title for IR meta (e.g. Drive file name). */
  title?: string;
};

/**
 * Convert a Google Docs `documents.get` payload into exchange IR.
 *
 * - `HEADING_1` paragraphs start chapters (`title` = heading text).
 * - Content before the first H1 is preamble (`title: null`).
 * - Native footnote references become `[N](note:id)` with fresh UUIDs.
 */
export function googleDocumentToExchange(
  doc: docs_v1.Schema$Document,
  options: GoogleDocImportOptions = {},
): ExchangeDocument {
  const createNoteId = options.createNoteId ?? randomUUID;
  const now = options.now ?? (() => new Date().toISOString());
  const timestamp = now();

  const footnotesMap = doc.footnotes ?? {};
  const noteByFootnoteId = new Map<string, { id: string; displayNumber: number }>();
  const notes: ExchangeNote[] = [];
  let nextDisplay = 1;

  const resolveFootnote = (footnoteId: string): string => {
    let entry = noteByFootnoteId.get(footnoteId);
    if (!entry) {
      const id = createNoteId();
      entry = { id, displayNumber: nextDisplay };
      nextDisplay += 1;
      noteByFootnoteId.set(footnoteId, entry);
      notes.push({
        id,
        body: extractFootnoteBody(footnotesMap[footnoteId]),
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
    return formatNoteLink(entry.id, entry.displayNumber);
  };

  const chapters: ExchangeChapter[] = [];
  let currentTitle: string | null = null;
  let currentLines: string[] = [];

  const flush = () => {
    const markdown = currentLines.join('\n').replace(/^\n+/, '').replace(/\n+$/, '');
    if (currentTitle === null && markdown.length === 0 && chapters.length === 0) {
      return;
    }
    chapters.push({ title: currentTitle, markdown });
    currentLines = [];
  };

  for (const el of doc.body?.content ?? []) {
    const paragraph = el.paragraph;
    if (!paragraph) continue;

    const namedStyle = paragraph.paragraphStyle?.namedStyleType ?? 'NORMAL_TEXT';
    const line = paragraphToMarkdown(paragraph, resolveFootnote);

    if (namedStyle === 'HEADING_1') {
      flush();
      currentTitle = line.trim();
      continue;
    }

    currentLines.push(line);
  }
  flush();

  if (
    chapters.length > 0 &&
    chapters[0]?.title === null &&
    chapters[0].markdown.length === 0 &&
    chapters.some((c) => c.title !== null)
  ) {
    chapters.splice(0, 1);
  }

  if (chapters.length === 0) {
    chapters.push({ title: null, markdown: '' });
  }

  const title = options.title ?? doc.title ?? undefined;
  return {
    meta: {
      ...(title !== undefined ? { title } : {}),
    },
    chapters,
    notes,
  };
}

function paragraphToMarkdown(
  paragraph: docs_v1.Schema$Paragraph,
  resolveFootnote: (footnoteId: string) => string,
): string {
  let text = '';
  for (const el of paragraph.elements ?? []) {
    if (el.footnoteReference?.footnoteId) {
      text += resolveFootnote(el.footnoteReference.footnoteId);
      continue;
    }
    if (el.textRun?.content) {
      text += textRunToMarkdown(el.textRun);
    }
  }
  // Google paragraphs include a trailing newline in the last text run.
  return text.replace(/\n$/, '');
}

function textRunToMarkdown(run: docs_v1.Schema$TextRun): string {
  const content = run.content ?? '';
  const style = run.textStyle;
  if (!style || content === '\n') return content;

  // Don't style the trailing paragraph newline.
  const trailingNl = content.endsWith('\n');
  let core = trailingNl ? content.slice(0, -1) : content;
  if (core.length === 0) return content;

  if (style.link?.url) {
    core = `[${core}](${style.link.url})`;
  }
  if (style.bold) core = `**${core}**`;
  if (style.italic) core = `*${core}*`;

  return trailingNl ? `${core}\n` : core;
}

function extractFootnoteBody(footnote: docs_v1.Schema$Footnote | undefined): string {
  if (!footnote?.content?.length) return '';

  const parts: string[] = [];
  for (const el of footnote.content) {
    const paragraph = el.paragraph;
    if (!paragraph) continue;
    let text = '';
    for (const pe of paragraph.elements ?? []) {
      if (pe.textRun?.content) text += pe.textRun.content;
    }
    parts.push(text.replace(/\n$/, '').trim());
  }
  return parts.filter((p) => p.length > 0).join('\n\n');
}
