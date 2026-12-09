import {
  Controller,
  Param,
  Sse,
  UseGuards,
  UseInterceptors,
  type MessageEvent,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProduces, ApiResponse } from '@nestjs/swagger';
import type { Observable } from 'rxjs';
import { DocumentEventsStreamPort } from '@/app/document/ports/document-events-stream.port';
import { documentEventsSse$ } from '@/app/document/document-events-sse';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentEventsController {
  constructor(private readonly eventsStream: DocumentEventsStreamPort) {}

  @Sse(':id/events')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @ApiOperation({
    summary: 'Stream document change hints (server-sent events)',
    description:
      'Each default SSE message carries a JSON payload ' +
      '`{ event: created|updated|deleted|lock.changed, id, revision, ... }`. ' +
      'Heartbeat messages use the `ping` event name and an empty object payload. ' +
      'Requires document READ membership.',
    operationId: 'streamDocumentEvents',
  })
  @ApiProduces('text/event-stream')
  @ApiResponse({ status: 200, description: 'text/event-stream' })
  @ApiResponse({ status: 403, description: 'Not a document member' })
  streamEvents(@Param('id') id: string): Observable<MessageEvent> {
    return documentEventsSse$(this.eventsStream.stream(id));
  }
}
