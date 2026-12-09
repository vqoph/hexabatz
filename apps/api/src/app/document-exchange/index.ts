export type {
  ExchangeChapter,
  ExchangeDocument,
  ExchangeMeta,
  ExchangeNote,
  MtDocument,
} from './exchange-document';

export { toExchange, fromExchange } from './markdown/mt-markdown';

export { toFootnotesMarkdown, fromFootnotesMarkdown } from './markdown/markdown-footnotes';
export type { FootnotesImportOptions, FootnotesImportResult } from './markdown/markdown-footnotes';

export type { ExchangeFormat, DocumentCodec } from './ports/document-codec.port';
export { DocumentCodecPort } from './ports/document-codec.port';

export { DOCUMENT_CODECS } from './document-codecs.token';
export { DocumentExchangeUseCases } from './document-exchange.use-cases';
export type { ExportDocumentResult, ImportDocumentInput } from './document-exchange.use-cases';
export {
  mimeTypeForFormat,
  extensionForFormat,
  sanitizeFilenameStem,
} from './document-exchange.mime';

export {
  publicationWithNotes,
  publicationWithNotesIds,
} from './__fixtures__/publication-with-notes';

export {
  escapeChapterMarkerTitle,
  findNoteLinks,
  formatChapterMarker,
  formatNoteLink,
  normalizeBodyNewlines,
  parseChapterMarkerTitle,
} from './markdown/markdown-utils';
export type { NoteLinkMatch } from './markdown/markdown-utils';
