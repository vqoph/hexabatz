import {
  Controller,
  Post,
  Param,
  Delete,
  Headers,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { DocumentLockUseCases } from '@/app/document/collaboration/document-lock.use-cases';
import {
  DocumentLockResponseDto,
  DocumentLockedResponseDto,
} from './dto/document-lock-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { parseActorClientIdHeader } from './document-http.helpers';

const CLIENT_ID_HEADER = {
  name: 'X-Client-Id',
  required: false,
  description: 'Opaque client instance id for events stream echo suppression (UUID preferred)',
} as const;

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentLocksController {
  constructor(private readonly documentLocks: DocumentLockUseCases) {}

  @Post(':id/lock')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentLockResponseDto)
  @ApiOperation({
    summary: 'Acquire edit lease on a document',
    description:
      'Short TTL (~90s). Same user + same X-Client-Id may refresh their lease. ' +
      'Another user, or the same user on a different client (tab/device), with an ' +
      'unexpired lease → 423 (use take-over to steal). Expired leases are free to take.',
    operationId: 'acquireDocumentLock',
  })
  @ApiResponse({ status: 200, type: DocumentLockResponseDto })
  @ApiHeader(CLIENT_ID_HEADER)
  @ApiResponse({
    status: 423,
    description: 'Lock held by another user',
    type: DocumentLockedResponseDto,
  })
  async acquireLock(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('x-client-id') clientIdHeader: string | undefined,
  ): Promise<DocumentLockResponseDto> {
    const { userId } = user;
    return this.documentLocks.acquireLock(id, userId, parseActorClientIdHeader(clientIdHeader));
  }

  @Post(':id/lock/take-over')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentLockResponseDto)
  @ApiOperation({
    summary: 'Force-take the edit lease from another user',
    description:
      'Always grants the lease to the caller. The previous holder loses write ' +
      'access on their next renew or save (423). Prefer acquire + read-only when possible.',
    operationId: 'takeOverDocumentLock',
  })
  @ApiHeader(CLIENT_ID_HEADER)
  @ApiResponse({ status: 200, type: DocumentLockResponseDto })
  async takeOverLock(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('x-client-id') clientIdHeader: string | undefined,
  ): Promise<DocumentLockResponseDto> {
    const { userId } = user;
    return this.documentLocks.takeOverLock(id, userId, parseActorClientIdHeader(clientIdHeader));
  }

  @Post(':id/lock/renew')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.OK)
  @TransformTo(DocumentLockResponseDto)
  @ApiOperation({
    summary: 'Renew edit lease (heartbeat while editor is open)',
    operationId: 'renewDocumentLock',
  })
  @ApiHeader(CLIENT_ID_HEADER)
  @ApiResponse({ status: 200, type: DocumentLockResponseDto })
  @ApiResponse({
    status: 423,
    description: 'You do not hold the lock',
    type: DocumentLockedResponseDto,
  })
  async renewLock(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('x-client-id') clientIdHeader: string | undefined,
  ): Promise<DocumentLockResponseDto> {
    const { userId } = user;
    return this.documentLocks.renewLock(id, userId, parseActorClientIdHeader(clientIdHeader));
  }

  @Delete(':id/lock')
  @CheckPolicies({ action: Action.UPDATE, subject: Document })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Release edit lease (only the holder)',
    operationId: 'releaseDocumentLock',
  })
  @ApiResponse({ status: 204 })
  @ApiHeader(CLIENT_ID_HEADER)
  @ApiResponse({
    status: 423,
    description: 'Lock held by another user',
    type: DocumentLockedResponseDto,
  })
  async releaseLock(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Headers('x-client-id') clientIdHeader: string | undefined,
  ): Promise<void> {
    const { userId } = user;
    await this.documentLocks.releaseLock(id, userId, parseActorClientIdHeader(clientIdHeader));
  }
}
