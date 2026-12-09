import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Res,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { DocumentCodexUseCases } from '@/app/document/codex/document-codex.use-cases';
import {
  DocumentCodexDto,
  PutDocumentCodexDto,
  SuggestCodexTagsBodyDto,
  SuggestCodexTagsResponseDto,
} from './dto/document-codex.dto';
import { DocumentConflictResponseDto } from './dto/document-conflict-response.dto';
import { DocumentLockedResponseDto } from './dto/document-lock-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { TransformInterceptor, TransformTo } from '@/api/common/interceptors/transform.interceptor';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import type { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { parseActorClientIdHeader, parseIfMatchRevision } from './document-http.helpers';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentCodexController {
  constructor(private readonly documentCodex: DocumentCodexUseCases) {}

  @Get(':id/codex')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @TransformTo(DocumentCodexDto)
  @ApiOperation({
    summary: 'Get narrative Codex (cards + relations)',
    operationId: 'getDocumentCodex',
  })
  @ApiResponse({ status: 200, type: DocumentCodexDto })
  async getCodex(@Param('id') id: string): Promise<DocumentCodexDto> {
    return this.documentCodex.getCodex(id);
  }

  @Put(':id/codex')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentCodexDto)
  @ApiOperation({
    summary: 'Replace narrative Codex (If-Match revision + edit lock required)',
    description:
      'Optimistic concurrency: send `If-Match: <revision>` (ETag from GET/PUT). ' +
      'If another user holds an unexpired edit lease → 423. Otherwise PUT takes/renews the lease. ' +
      'Stale revision → 409. Successful PUT bumps document.revision, may create a history ' +
      'checkpoint (body+notes+codex), writes only head/codex.json, and returns new ETag / ' +
      'X-Document-Revision.',
    operationId: 'putDocumentCodex',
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
  @ApiResponse({ status: 200, type: DocumentCodexDto })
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
  async putCodex(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Headers('x-client-id') clientIdHeader: string | undefined,
    @Body() dto: PutDocumentCodexDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DocumentCodexDto> {
    const { userId } = user;
    const expectedRevision = parseIfMatchRevision(ifMatch);
    const { checkpointMode, ...codex } = dto;
    const { document, codex: saved } = await this.documentCodex.putCodex(id, userId, codex, {
      expectedRevision,
      checkpointMode,
      actorClientId: parseActorClientIdHeader(clientIdHeader),
    });
    res.setHeader('ETag', `"${document.revision}"`);
    res.setHeader('X-Document-Revision', String(document.revision));
    return saved;
  }

  @Post(':id/codex/suggest-tags')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(SuggestCodexTagsResponseDto)
  @ApiOperation({
    summary: 'Suggest Codex tags from manuscript and cards (YAKE)',
    operationId: 'suggestDocumentCodexTags',
  })
  @ApiResponse({ status: 200, type: SuggestCodexTagsResponseDto })
  async suggestTags(
    @Param('id') id: string,
    @Body() body: SuggestCodexTagsBodyDto,
  ): Promise<SuggestCodexTagsResponseDto> {
    return this.documentCodex.suggestTags(id, body);
  }
}
