import { Module } from '@nestjs/common';
import { ListThumbnailGeneratorPort } from '@/app/document/ports/list-thumbnail-generator.port';
import { ListThumbnailGeneratorService } from './list-thumbnail-generator.service';

@Module({
  providers: [
    ListThumbnailGeneratorService,
    { provide: ListThumbnailGeneratorPort, useExisting: ListThumbnailGeneratorService },
  ],
  exports: [ListThumbnailGeneratorPort, ListThumbnailGeneratorService],
})
export class PreviewModule {}
