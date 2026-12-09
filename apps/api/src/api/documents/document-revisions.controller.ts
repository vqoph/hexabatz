import {
  Controller,
  Get,
  Post,
  Param,
  Headers,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiHeader } from '@nestjs/swagger';
import type { Response } from 'express';
import { DocumentHistoryUseCases } from '@/app/document/history/document-history.use-cases';
import { DocumentResponseDto } from './dto/document-response.dto';
import { DocumentConflictResponseDto } from './dto/document-conflict-response.dto';
import {
  DocumentRevisionSnapshotResponseDto,
  DocumentRevisionsResponseDto,
} from './dto/document-revisions.dto';
import { DocumentLockedResponseDto } from './dto/document-lock-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { parseIfMatchRevision, toDocumentResponse } from './document-http.helpers';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentRevisionsController {
  constructor(private readonly documentHistoryUseCases: DocumentHistoryUseCases) {}

  @Get(':id/revisions')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @TransformTo(DocumentRevisionsResponseDto)
  @ApiOperation({
    summary: 'List document history checkpoints (newest first)',
    operationId: 'listDocumentRevisions',
  })
  @ApiResponse({ status: 200, type: DocumentRevisionsResponseDto })
  async listRevisions(@Param('id') id: string): Promise<DocumentRevisionsResponseDto> {
    return this.documentHistoryUseCases.list(id);
  }

  @Get(':id/revisions/:revision')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @TransformTo(DocumentRevisionSnapshotResponseDto)
  @ApiOperation({
    summary: 'Get a document history checkpoint snapshot',
    operationId: 'getDocumentRevision',
  })
  @ApiResponse({ status: 200, type: DocumentRevisionSnapshotResponseDto })
  @ApiResponse({ status: 404, description: 'Checkpoint not found' })
  async getRevision(
    @Param('id') id: string,
    @Param('revision') revisionParam: string,
  ): Promise<DocumentRevisionSnapshotResponseDto> {
    const revision = Number.parseInt(revisionParam, 10);
    if (!Number.isFinite(revision) || revision < 1) {
      throw new BadRequestException('revision must be a positive integer');
    }
    return this.documentHistoryUseCases.getSnapshot(id, revision);
  }

  @Post(':id/revisions/:revision/restore')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentResponseDto)
  @ApiOperation({
    summary: 'Restore a history checkpoint as the current document',
    description:
      'Archives the live document if needed, then writes the checkpoint body/notes/(codex when present) ' +
      'as a new revision (If-Match + edit lock required). No human merge — restore is absolute. ' +
      'Legacy envelopes without codex leave the current head/codex.json unchanged.',
    operationId: 'restoreDocumentRevision',
  })
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Expected document revision (plain number or quoted ETag)',
  })
  @ApiResponse({ status: 200, type: DocumentResponseDto })
  @ApiResponse({
    status: 409,
    description: 'Stale revision — reload server copy',
    type: DocumentConflictResponseDto,
  })
  @ApiResponse({
    status: 423,
    description: 'Edit lock held by another user',
    type: DocumentLockedResponseDto,
  })
  async restoreRevision(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Param('revision') revisionParam: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Record<string, unknown>> {
    const { userId } = user;
    const revision = Number.parseInt(revisionParam, 10);
    if (!Number.isFinite(revision) || revision < 1) {
      throw new BadRequestException('revision must be a positive integer');
    }
    const expectedRevision = parseIfMatchRevision(ifMatch);
    const { document, body, notes, biblio, codex } = await this.documentHistoryUseCases.restore(
      id,
      revision,
      {
        expectedRevision,
        userId,
      },
    );
    res.setHeader('ETag', `"${document.revision}"`);
    return toDocumentResponse(document, body, notes, codex, biblio);
  }
}
