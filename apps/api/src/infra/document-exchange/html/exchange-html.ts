import he from 'he';
import { requireHexabatzCoreWasm } from 'ts-shared';
import type { ExchangeChapter, ExchangeDocument, ExchangeNote } from '@/app/document-exchange';
import { buildPdfDocumentCss, resolveExportLayout } from '../export-layout';
import { planNoteCitations, type NoteCitationPlan } from './note-citations';
import { renderMarkdownBlocks } from './markdown-to-html';

function escapeHtml(text: string): string {
  return he.encode(text, { useNamedReferences: true });
}

/** Inline citation → endnote; only the first occurrence anchors the back-link. */
function createPdfNoteRefRenderer(): (noteId: string, number: number) => string {
  const anchored = new Set<string>();
  return (noteId, number) => {
    const safe = escapeHtml(noteId);
    const idAttr = anchored.has(noteId) ? '' : ` id="fnref-${safe}"`;
    anchored.add(noteId);
    return `<sup class="fn-ref"${idAttr}><a href="#fn-${safe}">${number}</a></sup>`;
  };
}

const EMPTY_NOTE_NUMBERS = new Map<string, number>();

/**
 * Pages-mode chapter endnotes: border-top list after the chapter body.
 * Bodies use the note markdown subset (bold/italic/lists), same as the
 * TipTap decoration widget. The mark links back to the first in-text citation.
 */
function renderChapterEndnotes(notes: ExchangeNote[], plan: NoteCitationPlan): string {
  if (notes.length === 0) return '';

  const items = notes
    .map((note) => {
      const number = plan.numberById.get(note.id)!;
      const safe = escapeHtml(note.id);
      const body = renderMarkdownBlocks(note.body.trim(), {
        numberById: EMPTY_NOTE_NUMBERS,
        renderNoteRef: (_id, n) => String(n),
      });
      return `<div class="chapter-endnote" id="fn-${safe}" data-chapter-endnote-id="${safe}">
<a class="chapter-endnote__mark" href="#fnref-${safe}">[${number}]</a>
<div class="chapter-endnote__body">${body}</div>
</div>`;
    })
    .join('\n');

  return `<aside class="chapter-endnotes" data-testid="chapter-endnotes">
<div class="chapter-endnotes__list" role="list">
${items}
</div>
</aside>`;
}

function chapterTitleLabel(chapter: ExchangeChapter, index: number): string | null {
  if (chapter.title !== null && chapter.title.length > 0) {
    return chapter.title;
  }
  if (chapter.title === null && index === 0) {
    return null;
  }
  return `Chapter ${index + 1}`;
}

function renderCoverHtml(title: string, author: string | undefined): string {
  const authorBlock =
    author && author.length > 0
      ? `\n<hr class="cover-rule" />\n<p class="cover-author">${escapeHtml(author)}</p>`
      : '';

  // Cover uses a paragraph (not h1) so Chromium's PDF outline starts at chapters.
  return `<section class="cover" aria-label="Cover">
<p class="cover-title">${escapeHtml(title)}</p>${authorBlock}
</section>`;
}

function renderChapterHtml(
  chapter: ExchangeChapter,
  index: number,
  plan: NoteCitationPlan,
  chapterNotes: ExchangeNote[],
  renderNoteRef: (noteId: string, number: number) => string,
  nextHeadingId: () => string,
): string {
  const titleLabel = chapterTitleLabel(chapter, index);
  const titleSheet =
    titleLabel === null
      ? ''
      : `<div class="chapter-title-sheet" id="chapter-${index}">\n<h1 class="chapter-title">${escapeHtml(titleLabel)}</h1>\n</div>\n`;
  const body = renderMarkdownBlocks(chapter.markdown, {
    numberById: plan.numberById,
    renderNoteRef,
    nextHeadingId,
  });
  const endnotes = renderChapterEndnotes(chapterNotes, plan);
  const endnotesBlock = endnotes.length > 0 ? `\n${endnotes}` : '';
  return `${titleSheet}<div class="chapter-body">\n${body}\n</div>${endnotesBlock}`.trim();
}

/**
 * Build a print-oriented HTML document from the exchange IR (PDF pipeline).
 *
 * Opens with a minimal classic cover (title + optional author) as front matter
 * outside destination folio identity, then a continuous `#destination-flow`
 * for measure → paginateDocument → fixed sheets. Chromium must not fragment
 * the continuous flow; fixed sheets are built after measurement.
 */
export function buildPdfDocumentHtml(doc: ExchangeDocument): string {
  const plan = planNoteCitations(doc);
  const title = doc.meta.title?.trim() || 'Document';
  const author = doc.meta.author?.trim() || undefined;
  const lang = requireHexabatzCoreWasm().resolveTypographyLocaleId(doc.meta.language);
  const layout = resolveExportLayout(doc.meta);

  const coverHtml = renderCoverHtml(title, author);
  const notesByChapterIndex = new Map(
    plan.byChapter.map((entry) => [entry.chapterIndex, entry.notes] as const),
  );
  const renderNoteRef = createPdfNoteRefRenderer();
  let headingIndex = 0;
  const nextHeadingId = () => `heading-${headingIndex++}`;

  const chaptersHtml = doc.chapters
    .map((chapter, index) => {
      const chapterNotes = notesByChapterIndex.get(index) ?? [];
      const inner = renderChapterHtml(
        chapter,
        index,
        plan,
        chapterNotes,
        renderNoteRef,
        nextHeadingId,
      );
      return `<section class="chapter" data-chapter-index="${index}">\n${inner}\n</section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>${buildPdfDocumentCss(layout)}</style>
</head>
<body>
${coverHtml}
<div id="destination-flow" class="destination-page" data-testid="destination-flow">
${chaptersHtml}
</div>
</body>
</html>
`;
}
