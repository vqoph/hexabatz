import type { ExchangeDocument } from '../exchange-document';

/**
 * File formats handled by {@link DocumentCodec} adapters (Wave 1+).
 *
 * Google Docs uses the same {@link ExchangeDocument} IR but stays outside this
 * codec port (enriched GoogleDocsPort).
 */
export type ExchangeFormat = 'docx' | 'odt' | 'rtf' | 'md' | 'pdf' | 'epub';

/**
 * Port for binary/text document codecs.
 *
 * - Bidirectional formats (`docx`, `odt`, `rtf`, `md`): implement `import`.
 * - Export-only (`pdf`, `epub`): `supportsImport === false`; `import` omitted.
 */
export interface DocumentCodec {
  readonly format: ExchangeFormat;
  readonly supportsImport: boolean;
  export(doc: ExchangeDocument): Promise<Uint8Array>;
  import?(bytes: Uint8Array): Promise<ExchangeDocument>;
}

/**
 * Nest-friendly abstract port. Wave 1 adapters extend this (or implement
 * {@link DocumentCodec} directly and bind via a multi-provider token).
 */
export abstract class DocumentCodecPort implements DocumentCodec {
  abstract readonly format: ExchangeFormat;
  abstract readonly supportsImport: boolean;
  abstract export(doc: ExchangeDocument): Promise<Uint8Array>;
}
