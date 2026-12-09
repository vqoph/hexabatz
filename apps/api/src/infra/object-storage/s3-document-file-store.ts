import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DocumentFileStorePort,
  DocumentMetaFile,
} from '@/app/document/ports/document-file-store.port';
import type { CodexFile, DocumentBibliography, DocumentNoteRecord } from 'ts-shared';
import { EMPTY_CODEX_FILE, normalizeBibliography } from 'ts-shared';
import { createS3Client, isS3ObjectNotFound, S3_CLIENT } from './s3-client.provider';

@Injectable()
export class S3DocumentFileStore extends DocumentFileStorePort {
  private readonly logger = new Logger(S3DocumentFileStore.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly documentPrefix: string;

  constructor(configService: ConfigService, @Optional() @Inject(S3_CLIENT) client?: S3Client) {
    super();
    this.bucket = configService.get<string>('storage.s3.bucket')!;
    this.documentPrefix = configService.get<string>('storage.s3.documentPrefix') || 'documents/';
    this.client = client ?? createS3Client(configService);
  }

  relativePathFor(documentId: string): string {
    return `${this.documentPrefix.replace(/\/?$/, '/')}${documentId}`;
  }

  private headKey(documentId: string, fileName: string): string {
    return `${this.relativePathFor(documentId)}/head/${fileName}`;
  }

  private async putText(key: string, body: string, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: Buffer.from(body, 'utf8'),
        ContentType: contentType,
      }),
    );
  }

  private async getText(key: string): Promise<string | null> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      if (!response.Body) {
        return null;
      }
      return await response.Body.transformToString('utf8');
    } catch (error) {
      if (isS3ObjectNotFound(error)) {
        return null;
      }
      throw error;
    }
  }

  async write(documentId: string, content: string, meta: DocumentMetaFile): Promise<void> {
    await this.putText(
      this.headKey(documentId, 'content.md'),
      content,
      'text/markdown; charset=utf-8',
    );
    await this.putText(
      this.headKey(documentId, 'meta.json'),
      JSON.stringify(meta, null, 2),
      'application/json',
    );
  }

  async readContent(documentId: string): Promise<string> {
    return (await this.getText(this.headKey(documentId, 'content.md'))) ?? '';
  }

  async readMeta(documentId: string): Promise<DocumentMetaFile | null> {
    const raw = await this.getText(this.headKey(documentId, 'meta.json'));
    if (raw === null) {
      return null;
    }
    return JSON.parse(raw) as DocumentMetaFile;
  }

  async readNotes(documentId: string): Promise<DocumentNoteRecord[]> {
    const raw = await this.getText(this.headKey(documentId, 'notes.json'));
    if (raw === null) {
      return [];
    }
    const parsed = JSON.parse(raw) as { notes?: DocumentNoteRecord[] };
    return Array.isArray(parsed.notes) ? parsed.notes : [];
  }

  async writeNotes(documentId: string, notes: DocumentNoteRecord[]): Promise<void> {
    await this.putText(
      this.headKey(documentId, 'notes.json'),
      JSON.stringify({ notes }, null, 2),
      'application/json',
    );
  }

  async readBiblio(documentId: string): Promise<DocumentBibliography> {
    const raw = await this.getText(this.headKey(documentId, 'biblio.json'));
    if (raw === null) {
      return [];
    }
    return normalizeBibliography(JSON.parse(raw));
  }

  async writeBiblio(documentId: string, biblio: DocumentBibliography): Promise<void> {
    await this.putText(
      this.headKey(documentId, 'biblio.json'),
      JSON.stringify(biblio, null, 2),
      'application/json',
    );
  }

  async readCodex(documentId: string): Promise<CodexFile> {
    const raw = await this.getText(this.headKey(documentId, 'codex.json'));
    if (raw === null) {
      return { ...EMPTY_CODEX_FILE };
    }
    const parsed = JSON.parse(raw) as CodexFile;
    return {
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      relations: Array.isArray(parsed.relations) ? parsed.relations : [],
    };
  }

  async writeCodex(documentId: string, codex: CodexFile): Promise<void> {
    await this.putText(
      this.headKey(documentId, 'codex.json'),
      JSON.stringify(codex, null, 2),
      'application/json',
    );
  }

  private async deletePrefix(prefix: string): Promise<void> {
    let continuationToken: string | undefined;
    do {
      const listed = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        }),
      );
      const keys = (listed.Contents ?? [])
        .map((obj) => obj.Key)
        .filter((key): key is string => Boolean(key));
      await Promise.all(
        keys.map(async (key) => {
          try {
            await this.client.send(
              new DeleteObjectCommand({
                Bucket: this.bucket,
                Key: key,
              }),
            );
          } catch (error) {
            if (!isS3ObjectNotFound(error)) {
              throw error;
            }
          }
        }),
      );
      continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined;
    } while (continuationToken);
  }

  async delete(documentId: string): Promise<void> {
    // Head only — history objects are cleared via DocumentHistoryStorePort.deleteAll.
    await this.deletePrefix(`${this.relativePathFor(documentId)}/head/`);
  }

  async wipeAll(): Promise<void> {
    try {
      await this.deletePrefix(this.documentPrefix);
      this.logger.log(`Wiped document objects under s3://${this.bucket}/${this.documentPrefix}`);
    } catch (error) {
      this.logger.warn(`Failed to wipe document objects: ${error}`);
    }
  }

  /** Exposed for tests / migration verify. */
  async headExists(documentId: string, fileName: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: this.headKey(documentId, fileName),
        }),
      );
      return true;
    } catch (error) {
      if (isS3ObjectNotFound(error)) {
        return false;
      }
      throw error;
    }
  }
}
