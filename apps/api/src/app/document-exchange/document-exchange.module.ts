import { Module } from '@nestjs/common';
import { DocumentUseCasesModule } from '@/app/document/document-use-cases.module';
import { MarkdownDocumentCodec } from '@/infra/document-exchange/md';
import { createPandocCodecs } from '@/infra/document-exchange/pandoc';
import { PdfDocumentCodec } from '@/infra/document-exchange/pdf';
import type { DocumentCodec } from './ports/document-codec.port';
import { DOCUMENT_CODECS } from './document-codecs.token';
import { DocumentExchangeUseCases } from './document-exchange.use-cases';

/**
 * Registers file {@link DocumentCodec} adapters and exchange use-cases.
 *
 * - md: in-process footnotes helpers
 * - pdf: Puppeteer (kept)
 * - docx / odt / rtf / epub: pandoc CLI
 *
 * Google Docs stays outside this module (enriched GoogleDocsPort).
 */
@Module({
  imports: [DocumentUseCasesModule],
  providers: [
    MarkdownDocumentCodec,
    {
      provide: PdfDocumentCodec,
      useFactory: () => new PdfDocumentCodec(),
    },
    {
      provide: DOCUMENT_CODECS,
      useFactory: (md: MarkdownDocumentCodec, pdf: PdfDocumentCodec): DocumentCodec[] => [
        ...createPandocCodecs(),
        md,
        pdf,
      ],
      inject: [MarkdownDocumentCodec, PdfDocumentCodec],
    },
    DocumentExchangeUseCases,
  ],
  exports: [DocumentExchangeUseCases],
})
export class DocumentExchangeModule {}
