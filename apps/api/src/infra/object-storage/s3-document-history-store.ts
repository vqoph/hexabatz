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
import { DocumentHistoryStorePort } from '@/app/document/ports/document-history-store.port';
import { DocumentCheckpointRepositoryPort } from '@/app/document/ports/document-checkpoint.repository.port';
import {
  canonicalizeEnvelope,
  emptyHistoryIndex,
  hashEnvelope,
} from '@/app/document/history/document-history.helpers';
import type {
  DocumentCheckpointMeta,
  DocumentHistoryEnvelope,
  DocumentHistoryIndex,
} from '@/app/document/types/document-history.types';
import { createS3Client, isS3ObjectNotFound, S3_CLIENT } from './s3-client.provider';

/**
 * Hybrid history store: content-addressed envelopes in S3-compatible object storage,
 * checkpoint timeline metadata in Postgres.
 */
@Injectable()
export class S3DocumentHistoryStore extends DocumentHistoryStorePort {
  private readonly logger = new Logger(S3DocumentHistoryStore.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly documentPrefix: string;

  constructor(
    configService: ConfigService,
    private readonly checkpoints: DocumentCheckpointRepositoryPort,
    @Optional() @Inject(S3_CLIENT) client?: S3Client,
  ) {
    super();
    this.bucket = configService.get<string>('storage.s3.bucket')!;
    this.documentPrefix = configService.get<string>('storage.s3.documentPrefix') || 'documents/';
    this.client = client ?? createS3Client(configService);
  }

  private docRoot(documentId: string): string {
    const prefix = this.documentPrefix.replace(/\/?$/, '/');
    return `${prefix}${documentId}`;
  }

  private objectKey(documentId: string, contentHash: string): string {
    const hh = contentHash.slice(0, 2);
    return `${this.docRoot(documentId)}/history/objects/${hh}/${contentHash}`;
  }

  async readIndex(documentId: string): Promise<DocumentHistoryIndex> {
    const checkpoints = await this.checkpoints.listByDocumentId(documentId);
    return {
      schemaVersion: 1,
      checkpoints,
    };
  }

  async writeIndex(documentId: string, index: DocumentHistoryIndex): Promise<void> {
    await this.checkpoints.replaceAll(documentId, index.checkpoints);
  }

  async putEnvelope(
    documentId: string,
    envelope: DocumentHistoryEnvelope,
  ): Promise<{ contentHash: string; byteLength: number }> {
    const contentHash = hashEnvelope(envelope);
    const bytes = Buffer.from(canonicalizeEnvelope(envelope), 'utf8');
    const key = this.objectKey(documentId, contentHash);

    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      // Content-addressed dedup: identical envelope already stored.
      return { contentHash, byteLength: bytes.byteLength };
    } catch (error) {
      if (!isS3ObjectNotFound(error)) {
        throw error;
      }
    }

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: bytes,
        ContentType: 'application/json',
      }),
    );
    return { contentHash, byteLength: bytes.byteLength };
  }

  async readEnvelope(
    documentId: string,
    contentHash: string,
  ): Promise<DocumentHistoryEnvelope | null> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: this.objectKey(documentId, contentHash),
        }),
      );
      if (!response.Body) {
        return null;
      }
      const raw = await response.Body.transformToString('utf8');
      const parsed = JSON.parse(raw) as DocumentHistoryEnvelope;
      if (
        parsed?.schemaVersion !== 1 ||
        typeof parsed.body !== 'string' ||
        !Array.isArray(parsed.notes)
      ) {
        this.logger.warn(`Invalid history envelope for ${documentId}@${contentHash}`);
        return null;
      }
      const envelope: DocumentHistoryEnvelope = {
        schemaVersion: 1,
        payloadEncoding: parsed.payloadEncoding ?? 'utf8-plain',
        body: parsed.body,
        notes: parsed.notes,
      };
      // Legacy envelopes omit codex/biblio; keep them optional so restore leaves head alone.
      if (
        parsed.codex !== undefined &&
        typeof parsed.codex === 'object' &&
        Array.isArray(parsed.codex.cards) &&
        Array.isArray(parsed.codex.relations)
      ) {
        envelope.codex = parsed.codex;
      }
      if (Array.isArray(parsed.biblio)) {
        envelope.biblio = parsed.biblio;
      }
      return envelope;
    } catch (error) {
      if (isS3ObjectNotFound(error)) {
        return null;
      }
      throw error;
    }
  }

  async findCheckpointByRevision(
    documentId: string,
    revision: number,
  ): Promise<DocumentCheckpointMeta | null> {
    return this.checkpoints.findByRevision(documentId, revision);
  }

  async appendCheckpoint(
    documentId: string,
    meta: DocumentCheckpointMeta,
    envelope: DocumentHistoryEnvelope,
  ): Promise<DocumentCheckpointMeta> {
    // PUT order (plan): envelope object first, then Postgres checkpoint row.
    const stored = await this.putEnvelope(documentId, envelope);
    const checkpoint: DocumentCheckpointMeta = {
      ...meta,
      contentHash: stored.contentHash,
      byteLength: stored.byteLength,
    };
    return this.checkpoints.upsert(documentId, checkpoint);
  }

  async deleteAll(documentId: string): Promise<void> {
    await this.checkpoints.deleteAll(documentId);

    const prefix = `${this.docRoot(documentId)}/history/`;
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
}

export { emptyHistoryIndex };
