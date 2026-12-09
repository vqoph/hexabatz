/**
 * Intermediate representation for document import/export.
 *
 * Wave 1+ codecs convert between this shape and external formats.
 * Canonical Hexabatz storage remains `content.md` + `notes.json`;
 * use {@link toExchange} / {@link fromExchange} to bridge.
 */

import type {
  DocumentEditorAddons,
  DocumentPageLayout,
  DocumentTypographyId,
  DocumentType,
} from 'ts-shared';

/** Lightweight document metadata carried through exchange. */
export interface ExchangeMeta {
  title?: string;
  author?: string;
  language?: string;
  /** OFL family id — same wire type as document.typography. */
  typography?: DocumentTypographyId;
  /** Destination page layout — same wire type as document.pageLayout. */
  pageLayout?: DocumentPageLayout;
  /** Editor toolbar addons — same wire type as document.editorAddons. */
  editorAddons?: DocumentEditorAddons;
  /** Document type — same wire type as document.documentType. */
  documentType?: DocumentType;
}

/** One cited footnote in the exchange IR. */
export interface ExchangeNote {
  id: string;
  body: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * A chapter (or preamble) slice of the document body.
 *
 * - `title === null` — preamble before the first chapter marker
 * - `title !== null` — content after `<!-- section: chapter title="…" -->`
 *
 * `markdown` is the Hexabatz editorial subset **without** the chapter marker
 * line. Inline note citations use `[N](note:id)`.
 */
export interface ExchangeChapter {
  title: string | null;
  markdown: string;
}

/**
 * Document exchange IR: chapter structure + notes sidecar.
 *
 * V1 note scope follows chapter of first citation on PDF export (chapter
 * endnotes); Markdown/Pandoc/Google keep document-level footnotes.
 */
export interface ExchangeDocument {
  meta: ExchangeMeta;
  chapters: ExchangeChapter[];
  notes: ExchangeNote[];
}

/** Hexabatz canonical pair used as exchange source/sink. */
export interface MtDocument {
  body: string;
  notes: ExchangeNote[];
  title?: string;
  author?: string;
  language?: string;
  typography?: DocumentTypographyId;
  pageLayout?: DocumentPageLayout;
  editorAddons?: DocumentEditorAddons;
  documentType?: DocumentType;
}
