import { Injectable } from '@nestjs/common';
import type { ExchangeDocument } from '@/app/document-exchange/exchange-document';
import {
  fromFootnotesMarkdown,
  toFootnotesMarkdown,
} from '@/app/document-exchange/markdown/markdown-footnotes';
import { DocumentCodecPort } from '@/app/document-exchange/ports/document-codec.port';

/**
 * Bidirectional Markdown codec: ExchangeDocument ↔ GFM/Pandoc footnotes.
 *
 * Thin wrapper over {@link toFootnotesMarkdown} / {@link fromFootnotesMarkdown}.
 */
@Injectable()
export class MarkdownDocumentCodec extends DocumentCodecPort {
  readonly format = 'md' as const;
  readonly supportsImport = true;

  async export(doc: ExchangeDocument): Promise<Uint8Array> {
    return new TextEncoder().encode(toFootnotesMarkdown(doc));
  }

  async import(bytes: Uint8Array): Promise<ExchangeDocument> {
    const text = new TextDecoder('utf-8').decode(bytes);
    return fromFootnotesMarkdown(text).document;
  }
}
