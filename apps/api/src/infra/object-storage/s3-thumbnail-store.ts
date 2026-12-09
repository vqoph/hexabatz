import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThumbnailStorePort, ThumbnailVariant } from '@/app/document/ports/thumbnail-store.port';
import { createS3Client, isS3ObjectNotFound, S3_CLIENT } from './s3-client.provider';

const THUMBNAIL_VARIANTS: ThumbnailVariant[] = ['light', 'dark'];

@Injectable()
export class S3ThumbnailStore extends ThumbnailStorePort {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly thumbnailPrefix: string;

  constructor(configService: ConfigService, @Optional() @Inject(S3_CLIENT) client?: S3Client) {
    super();
    this.bucket = configService.get<string>('storage.s3.bucket')!;
    this.thumbnailPrefix = configService.get<string>('storage.s3.thumbnailPrefix')!;

    this.client = client ?? createS3Client(configService);
  }

  keyFor(documentId: string, variant: ThumbnailVariant): string {
    return `${this.thumbnailPrefix}${documentId}/${variant}.png`;
  }

  async put(documentId: string, variant: ThumbnailVariant, buffer: Buffer): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.keyFor(documentId, variant),
        Body: buffer,
        ContentType: 'image/png',
      }),
    );
  }

  async get(documentId: string, variant: ThumbnailVariant): Promise<Buffer | null> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: this.keyFor(documentId, variant),
        }),
      );
      if (!response.Body) {
        return null;
      }
      const bytes = await response.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (error) {
      if (isS3ObjectNotFound(error)) {
        return null;
      }
      throw error;
    }
  }

  async exists(documentId: string, variant: ThumbnailVariant): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: this.keyFor(documentId, variant),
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

  async delete(documentId: string): Promise<void> {
    await Promise.all(
      THUMBNAIL_VARIANTS.map(async (variant) => {
        try {
          await this.client.send(
            new DeleteObjectCommand({
              Bucket: this.bucket,
              Key: this.keyFor(documentId, variant),
            }),
          );
        } catch (error) {
          if (!isS3ObjectNotFound(error)) {
            throw error;
          }
        }
      }),
    );
  }
}
