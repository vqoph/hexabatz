import type { ExchangeDocument, ExchangeNote } from '@/app/document-exchange';
import { findNoteLinks } from '@/app/document-exchange';

export type ChapterCitedNotes = {
  chapterIndex: number;
  notes: ExchangeNote[];
};

export type NoteCitationPlan = {
  /**
   * Note id → chapter-local display number (resets per chapter), matching
   * `resolveDocumentNotes` / pages-mode endnotes.
   */
  numberById: Map<string, number>;
  /** Cited notes in first-citation order across the document. */
  cited: ExchangeNote[];
  /** Cited notes grouped by the chapter of their first citation. */
  byChapter: ChapterCitedNotes[];
  /** @deprecated Alias of `cited` — kept for callers that still expect it. */
  footnotes: ExchangeNote[];
};

/**
 * Resolve footnote numbering for export.
 *
 * Numbers restart at 1 in each chapter (first-citation order within that
 * chapter), matching the public pages-mode chapter endnotes. Notes without a
 * body citation are ignored.
 */
export function planNoteCitations(doc: ExchangeDocument): NoteCitationPlan {
  const notesById = new Map(doc.notes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  const cited: ExchangeNote[] = [];
  const byChapter: ChapterCitedNotes[] = [];
  const numberById = new Map<string, number>();

  for (let chapterIndex = 0; chapterIndex < doc.chapters.length; chapterIndex += 1) {
    const chapter = doc.chapters[chapterIndex]!;
    const chapterNotes: ExchangeNote[] = [];

    for (const link of findNoteLinks(chapter.markdown)) {
      if (seen.has(link.noteId)) continue;
      const note = notesById.get(link.noteId);
      if (!note) continue;
      seen.add(link.noteId);
      chapterNotes.push(note);
      numberById.set(note.id, chapterNotes.length);
      cited.push(note);
    }

    if (chapterNotes.length > 0) {
      byChapter.push({ chapterIndex, notes: chapterNotes });
    }
  }

  return { numberById, cited, byChapter, footnotes: cited };
}
