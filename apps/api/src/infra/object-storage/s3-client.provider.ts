import { S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import type { FactoryProvider } from '@nestjs/common';

export const S3_CLIENT = Symbol('S3_CLIENT');

export function createS3Client(configService: ConfigService): S3Client {
  const endpoint = configService.get<string>('storage.s3.endpoint');
  const accessKeyId = configService.get<string>('storage.s3.accessKey');
  const secretAccessKey = configService.get<string>('storage.s3.secretKey');

  return new S3Client({
    region: 'us-east-1',
    endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: accessKeyId ?? '',
      secretAccessKey: secretAccessKey ?? '',
    },
  });
}

export const s3ClientProvider: FactoryProvider<S3Client> = {
  provide: S3_CLIENT,
  useFactory: (configService: ConfigService) => createS3Client(configService),
  inject: [ConfigService],
};

export function isS3ObjectNotFound(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const name = 'name' in error ? String(error.name) : '';
  const code = 'Code' in error ? String(error.Code) : '';
  const httpStatus =
    '$metadata' in error &&
    error.$metadata &&
    typeof error.$metadata === 'object' &&
    'httpStatusCode' in error.$metadata
      ? Number(error.$metadata.httpStatusCode)
      : undefined;
  return (
    name === 'NoSuchKey' ||
    name === 'NotFound' ||
    code === 'NoSuchKey' ||
    code === 'NotFound' ||
    httpStatus === 404
  );
}
