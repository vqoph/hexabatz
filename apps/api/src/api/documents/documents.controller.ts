import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Headers,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiHeader,
  ApiProduces,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { DocumentUseCases } from '@/app/document/document.use-cases';
import { DocumentPaginationUseCases } from '@/app/document/pagination/document-pagination.use-cases';
import { AuthUseCases } from '@/app/auth/auth.use-cases';
import { DocumentRepositoryPort } from '@/app/document/ports/document.repository.port';
import {
  ThumbnailStorePort,
  type ThumbnailVariant,
} from '@/app/document/ports/thumbnail-store.port';
import { CreateDocumentDto } from './dto/create-document.dto';
import { GetAllDocumentsQueryDto } from './dto/get-all-documents-query.dto';
import { PatchDocumentDto } from './dto/patch-document.dto';
import { PutDocumentDto } from './dto/put-document.dto';
import { PaginateDocumentDto, PaginateDocumentResponseDto } from './dto/paginate-document.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import { CreateDocumentResponseDto } from './dto/create-document-response.dto';
import { DocumentOutlineResponseDto } from './dto/document-outline-response.dto';
import { DocumentConflictResponseDto } from './dto/document-conflict-response.dto';
import { DocumentLockedResponseDto } from './dto/document-lock-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { DocumentAccessGuard } from '@/infra/security/document-access.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { SetAccessCookie } from '@/api/common/decorators/auth-cookies.decorator';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import {
  parseActorClientIdHeader,
  parseIfMatchRevision,
  parseSinceCursor,
  toDocumentResponse,
} from './document-http.helpers';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentsController {
  constructor(
    private readonly documentUseCases: DocumentUseCases,
    private readonly documentPagination: DocumentPaginationUseCases,
    private readonly authUseCases: AuthUseCases,
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly thumbnailStore: ThumbnailStorePort,
  ) {}

  @Post()
  @SetAccessCookie()
  @TransformTo(CreateDocumentResponseDto)
  @ApiOperation({
    summary: 'Create a new document',
    operationId: 'createDocument',
  })
  @ApiResponse({ status: 201, type: CreateDocumentResponseDto })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateDocumentDto,
  ): Promise<{ document: Record<string, unknown>; accessToken: string }> {
    const { userId, email, jti } = user;
    const {
      document,
      body: createdBody,
      notes,
      biblio,
      codex,
    } = await this.documentUseCases.create(userId, dto);

    const accessToken = await this.authUseCases.refreshAccessToken(userId, email, jti);

    return {
      document: toDocumentResponse(document, createdBody, notes, codex, biblio),
      accessToken,
    };
  }

  @Get()
  @TransformTo(DocumentResponseDto)
  @ApiOperation({
    summary: 'List documents for current user',
    description:
      'Full list, optional FTS (`q`), or incremental registry pull (`since`). ' +
      '`since` is an ISO-8601 timestamp (or cursor encoding the same); returns rows with updatedAt > since.',
    operationId: 'getAllDocuments',
  })
  @ApiResponse({ status: 200, type: [DocumentResponseDto] })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: GetAllDocumentsQueryDto,
  ): Promise<Record<string, unknown>[]> {
    const { userId } = user;
    const { q, since } = query;
    const sinceDate = parseSinceCursor(since);
    const documents = await this.documentUseCases.findAll(userId, q, sinceDate);
    return documents.map((d) => toDocumentResponse(d));
  }

  @Post('paginate')
  @HttpCode(HttpStatus.OK)
  @TransformTo(PaginateDocumentResponseDto)
  @ApiOperation({
    summary: 'Compute destination page count and breaks (no persist)',
    description:
      'Runs core measureMarkdownPageBoxes (shared-assets metrics) + paginateDocument for live mobile/web debounce. ' +
      'Does not write to the database. Auth required.',
    operationId: 'paginateDocument',
  })
  @ApiResponse({ status: 200, type: PaginateDocumentResponseDto })
  paginate(@Body() dto: PaginateDocumentDto): PaginateDocumentResponseDto {
    return this.documentPagination.paginate(dto);
  }

  @Post(':id/duplicate')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @SetAccessCookie()
  @TransformTo(CreateDocumentResponseDto)
  @ApiOperation({
    summary: 'Duplicate a document (body + notes + biblio) as a new owned copy',
    description:
      'Creates a new document owned by the caller with copied body, notes, biblio, and meta. ' +
      'Members, locks, and Google links are not copied. Title is suffixed with " (copy)".',
    operationId: 'duplicateDocument',
  })
  @ApiResponse({ status: 201, type: CreateDocumentResponseDto })
  async duplicate(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<{ document: Record<string, unknown>; accessToken: string }> {
    const { userId, email, jti } = user;
    const { document, body, notes, biblio, codex } = await this.documentUseCases.duplicate(
      userId,
      id,
    );

    const accessToken = await this.authUseCases.refreshAccessToken(userId, email, jti);

    return {
      document: toDocumentResponse(document, body, notes, codex, biblio),
      accessToken,
    };
  }

  @Get(':id/raw')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @ApiOperation({
    summary: 'Get raw content.md bytes for sync workers',
    operationId: 'getDocumentRaw',
  })
  @ApiProduces('text/markdown', 'text/plain')
  @ApiResponse({ status: 200, description: 'Raw markdown body' })
  async raw(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const { document, body } = await this.documentUseCases.readRaw(id);
    res.setHeader('ETag', `"${document.revision}"`);
    res.setHeader('X-Document-Revision', String(document.revision));
    if (document.updatedAt) {
      res.setHeader(
        'X-Document-Updated-At',
        document.updatedAt instanceof Date
          ? document.updatedAt.toISOString()
          : String(document.updatedAt),
      );
    }
    res.status(HttpStatus.OK).type('text/markdown; charset=utf-8').send(body);
  }

  @Get(':id/thumbnail/light')
  @UseGuards(DocumentAccessGuard)
  @ApiOperation({
    summary: 'Stream light-theme list thumbnail PNG',
    operationId: 'getDocumentThumbnailLight',
  })
  @ApiProduces('image/png')
  @ApiResponse({ status: 200, description: 'PNG thumbnail' })
  @ApiResponse({ status: 404, description: 'Document or thumbnail not found' })
  async thumbnailLight(@Param('id') id: string, @Res() res: Response): Promise<void> {
    await this.streamThumbnail(id, 'light', res);
  }

  @Get(':id/thumbnail/dark')
  @UseGuards(DocumentAccessGuard)
  @ApiOperation({
    summary: 'Stream dark-theme list thumbnail PNG',
    operationId: 'getDocumentThumbnailDark',
  })
  @ApiProduces('image/png')
  @ApiResponse({ status: 200, description: 'PNG thumbnail' })
  @ApiResponse({ status: 404, description: 'Document or thumbnail not found' })
  async thumbnailDark(@Param('id') id: string, @Res() res: Response): Promise<void> {
    await this.streamThumbnail(id, 'dark', res);
  }

  @Get(':id')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @TransformTo(DocumentResponseDto)
  @ApiOperation({
    summary: 'Get a document by ID (meta + body)',
    operationId: 'getDocument',
  })
  @ApiResponse({ status: 200, type: DocumentResponseDto })
  async findOne(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Record<string, unknown>> {
    const { document, body, notes, biblio, codex } = await this.documentUseCases.findOne(id);
    res.setHeader('ETag', `"${document.revision}"`);
    return toDocumentResponse(document, body, notes, codex, biblio);
  }

  @Put(':id')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentResponseDto)
  @ApiOperation({
    summary: 'Replace document body/meta (If-Match revision + edit lock required)',
    description:
      'Optimistic concurrency: send `If-Match: <revision>` (ETag from GET/PUT). ' +
      'If another user holds an unexpired edit lease → 423. Otherwise PUT takes/renews the lease. ' +
      'Stale revision → 409. Successful PUT returns new ETag.',
    operationId: 'putDocument',
  })
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Expected document revision (plain number or quoted ETag)',
  })
  @ApiHeader({
    name: 'X-Client-Id',
    required: false,
    description: 'Opaque client instance id for events stream echo suppression (UUID preferred)',
  })
  @ApiResponse({ status: 200, type: DocumentResponseDto })
  @ApiResponse({
    status: 409,
    description: 'Stale revision — reload server copy; do not silent-clobber',
    type: DocumentConflictResponseDto,
  })
  @ApiResponse({
    status: 423,
    description: 'Edit lock held by another user (or lock not acquired)',
    type: DocumentLockedResponseDto,
  })
  async put(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Headers('x-client-id') clientIdHeader: string | undefined,
    @Body() dto: PutDocumentDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Record<string, unknown>> {
    const { userId } = user;
    const expectedRevision = parseIfMatchRevision(ifMatch);
    const actorClientId = parseActorClientIdHeader(clientIdHeader);
    const {
      document,
      body: savedBody,
      notes: savedNotes,
      biblio: savedBiblio,
      codex: savedCodex,
    } = await this.documentUseCases.put(id, {
      ...dto,
      expectedRevision,
      userId,
      actorClientId,
    });
    res.setHeader('ETag', `"${document.revision}"`);
    return toDocumentResponse(document, savedBody, savedNotes, savedCodex, savedBiblio);
  }

  @Patch(':id')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentResponseDto)
  @ApiOperation({
    summary: 'Update document title/meta only',
    operationId: 'patchDocument',
  })
  @ApiHeader({
    name: 'X-Client-Id',
    required: false,
    description: 'Opaque client instance id for events stream echo suppression (UUID preferred)',
  })
  @ApiResponse({ status: 200, type: DocumentResponseDto })
  async patch(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('x-client-id') clientIdHeader: string | undefined,
    @Body() dto: PatchDocumentDto,
  ): Promise<Record<string, unknown>> {
    const { userId } = user;
    const document = await this.documentUseCases.patch(id, {
      ...dto,
      userId,
      actorClientId: parseActorClientIdHeader(clientIdHeader),
    });
    return toDocumentResponse(document);
  }

  @Delete(':id')
  @CheckPolicies({ action: Action.DELETE, subject: Document })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a document',
    operationId: 'deleteDocument',
  })
  async remove(@Param('id') id: string): Promise<void> {
    await this.documentUseCases.remove(id);
  }

  @Get(':id/outline')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @TransformTo(DocumentOutlineResponseDto)
  @ApiOperation({
    summary: 'Get parsed outline (headings and chapter sections)',
    operationId: 'getDocumentOutline',
  })
  @ApiResponse({ status: 200, type: DocumentOutlineResponseDto })
  async outline(@Param('id') id: string) {
    return this.documentUseCases.getOutline(id);
  }

  private async streamThumbnail(
    id: string,
    variant: ThumbnailVariant,
    res: Response,
  ): Promise<void> {
    const document = await this.documentRepository.findById(id);
    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const objectKey =
      variant === 'light' ? document.listThumbnailLightKey : document.listThumbnailDarkKey;
    if (!objectKey) {
      throw new NotFoundException('Thumbnail not found');
    }

    const buffer = await this.thumbnailStore.get(id, variant);
    if (!buffer) {
      throw new NotFoundException('Thumbnail not found');
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, no-cache');
    if (document.listPreviewInputHash) {
      res.setHeader('ETag', `"${document.listPreviewInputHash}"`);
    }
    res.status(HttpStatus.OK).send(buffer);
  }
}
