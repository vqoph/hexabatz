import {
  Controller,
  Get,
  Param,
  Res,
  NotFoundException,
  HttpStatus,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiProduces } from '@nestjs/swagger';
import type { Response } from 'express';
import { DocumentPublicShareUseCases } from '@/app/document/collaboration/document-public-share.use-cases';
import {
  ThumbnailStorePort,
  type ThumbnailVariant,
} from '@/app/document/ports/thumbnail-store.port';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { PublicDocumentResponseDto } from './dto/public-share.dto';

@ApiTags('Public documents')
@Controller('public/documents')
@UseInterceptors(TransformInterceptor)
export class PublicDocumentsController {
  constructor(
    private readonly publicShare: DocumentPublicShareUseCases,
    private readonly thumbnailStore: ThumbnailStorePort,
  ) {}

  @Get(':token')
  @TransformTo(PublicDocumentResponseDto)
  @ApiOperation({
    summary: 'Read a publicly shared document (anyone with the link)',
    operationId: 'getPublicDocument',
  })
  @ApiResponse({ status: 200, type: PublicDocumentResponseDto })
  @ApiResponse({ status: 404, description: 'Unknown or disabled share token' })
  async getPublic(@Param('token') token: string) {
    return this.publicShare.readPublicByToken(token);
  }

  @Get(':token/thumbnail/light')
  @ApiOperation({
    summary: 'Stream light-theme thumbnail for a public document',
    operationId: 'getPublicDocumentThumbnailLight',
  })
  @ApiProduces('image/png')
  @ApiResponse({ status: 200, description: 'PNG thumbnail' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async thumbnailLight(@Param('token') token: string, @Res() res: Response): Promise<void> {
    await this.streamThumbnail(token, 'light', res);
  }

  @Get(':token/thumbnail/dark')
  @ApiOperation({
    summary: 'Stream dark-theme thumbnail for a public document',
    operationId: 'getPublicDocumentThumbnailDark',
  })
  @ApiProduces('image/png')
  @ApiResponse({ status: 200, description: 'PNG thumbnail' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async thumbnailDark(@Param('token') token: string, @Res() res: Response): Promise<void> {
    await this.streamThumbnail(token, 'dark', res);
  }

  private async streamThumbnail(
    token: string,
    variant: ThumbnailVariant,
    res: Response,
  ): Promise<void> {
    const document = await this.publicShare.findEnabledDocumentByToken(token);

    const objectKey =
      variant === 'light' ? document.listThumbnailLightKey : document.listThumbnailDarkKey;
    if (!objectKey) {
      throw new NotFoundException('Thumbnail not found');
    }

    const buffer = await this.thumbnailStore.get(document.id, variant);
    if (!buffer) {
      throw new NotFoundException('Thumbnail not found');
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=60');
    if (document.listPreviewInputHash) {
      res.setHeader('ETag', `"${document.listPreviewInputHash}"`);
    }
    res.status(HttpStatus.OK).send(buffer);
  }
}
