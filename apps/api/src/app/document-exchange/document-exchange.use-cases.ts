import {
  BadRequestException,
  Inject,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { DocumentNoteRecord } from 'ts-shared';
import { DocumentUseCases } from '@/app/document/document.use-cases';
import type { DocumentWithBody } from '@/app/document/types/document.types';
import { DOCUMENT_CODECS } from './document-codecs.token';
import {
  extensionForFormat,
  mimeTypeForFormat,
  sanitizeFilenameStem,
} from './document-exchange.mime';
import type { ExchangeDocument, ExchangeNote } from './exchange-document';
import { fromExchange, toExchange } from './markdown/mt-markdown';
import type { DocumentCodec, ExchangeFormat } from './ports/document-codec.port';

const ALL_FORMATS: readonly ExchangeFormat[] = ['docx', 'odt', 'rtf', 'md', 'pdf', 'epub'] as const;

const IMPORTABLE_FORMATS: readonly ExchangeFormat[] = ['docx', 'odt', 'rtf', 'md'] as const;

export type ExportDocumentResult = {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  format: ExchangeFormat;
};

export type ImportDocumentInput = {
  userId: string;
  format: ExchangeFormat;
  bytes: Uint8Array;
  /** Optional override; falls back to IR meta title then a default. */
  title?: string;
};

@Injectable()
export class DocumentExchangeUseCases {
  private readonly codecsByFormat: Map<ExchangeFormat, DocumentCodec>;

  constructor(
    private readonly documentUseCases: DocumentUseCases,
    @Inject(DOCUMENT_CODECS) codecs: DocumentCodec[],
  ) {
    this.codecsByFormat = new Map(codecs.map((codec) => [codec.format, codec]));
  }

  async export(documentId: string, format: ExchangeFormat): Promise<ExportDocumentResult> {
    const codec = this.requireCodec(format);
    const { document, body, notes } = await this.documentUseCases.findOne(documentId);
    const exchange = toExchange({
      body,
      notes,
      title: document.title,
      ...(document.author ? { author: document.author } : {}),
      ...(document.language ? { language: document.language } : {}),
      ...(document.typography ? { typography: document.typography } : {}),
      ...(document.pageLayout ? { pageLayout: document.pageLayout } : {}),
      ...(document.editorAddons ? { editorAddons: document.editorAddons } : {}),
    });
    const bytes = await codec.export(exchange);
    const stem = sanitizeFilenameStem(document.title);
    return {
      bytes,
      mimeType: mimeTypeForFormat(format),
      filename: `${stem}.${extensionForFormat(format)}`,
      format,
    };
  }

  async import(input: ImportDocumentInput): Promise<DocumentWithBody> {
    const { userId, format, bytes, title } = input;
    this.assertImportable(format);

    const codec = this.requireCodec(format);
    if (!codec.supportsImport || typeof codec.import !== 'function') {
      throw new UnsupportedMediaTypeException(`Import is not supported for format '${format}'`);
    }

    const exchange = await codec.import(bytes);
    const mt = fromExchange(exchange);
    const resolvedTitle = title?.trim() || exchange.meta.title?.trim() || 'Imported document';

    return this.documentUseCases.create(userId, {
      title: resolvedTitle,
      ...(exchange.meta.language ? { language: exchange.meta.language } : {}),
      ...(exchange.meta.typography ? { typography: exchange.meta.typography } : {}),
      ...(exchange.meta.pageLayout ? { pageLayout: exchange.meta.pageLayout } : {}),
      ...(exchange.meta.editorAddons ? { editorAddons: exchange.meta.editorAddons } : {}),
      body: mt.body,
      notes: toDocumentNotes(mt.notes),
    });
  }

  /** Parse and validate an export format query string. */
  parseExportFormat(raw: string | undefined): ExchangeFormat {
    if (!raw || raw.trim() === '') {
      throw new BadRequestException(`format is required (one of: ${ALL_FORMATS.join(', ')})`);
    }
    const format = raw.trim().toLowerCase() as ExchangeFormat;
    if (!ALL_FORMATS.includes(format)) {
      throw new BadRequestException(
        `Unsupported format '${raw}'. Expected one of: ${ALL_FORMATS.join(', ')}`,
      );
    }
    return format;
  }

  /** Parse and validate an import format (rejects pdf/epub with 415). */
  parseImportFormat(raw: string | undefined): ExchangeFormat {
    if (!raw || raw.trim() === '') {
      throw new BadRequestException(
        `format is required (one of: ${IMPORTABLE_FORMATS.join(', ')})`,
      );
    }
    const format = raw.trim().toLowerCase() as ExchangeFormat;
    if (!ALL_FORMATS.includes(format)) {
      throw new BadRequestException(
        `Unsupported format '${raw}'. Expected one of: ${IMPORTABLE_FORMATS.join(', ')}`,
      );
    }
    this.assertImportable(format);
    return format;
  }

  private assertImportable(format: ExchangeFormat): void {
    if (!IMPORTABLE_FORMATS.includes(format)) {
      throw new UnsupportedMediaTypeException(`Import is not supported for format '${format}'`);
    }
  }

  private requireCodec(format: ExchangeFormat): DocumentCodec {
    const codec = this.codecsByFormat.get(format);
    if (!codec) {
      throw new BadRequestException(`No codec registered for format '${format}'`);
    }
    return codec;
  }
}

function toDocumentNotes(notes: ExchangeNote[]): DocumentNoteRecord[] {
  return notes.map((note) => ({
    id: note.id,
    body: note.body,
    createdAt: note.createdAt ?? '1970-01-01T00:00:00.000Z',
    updatedAt: note.updatedAt ?? '1970-01-01T00:00:00.000Z',
  }));
}

/** Re-export for tests that build IR without going through codecs. */
export type { ExchangeDocument };
