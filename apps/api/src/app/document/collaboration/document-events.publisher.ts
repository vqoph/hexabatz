import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ResourceEvent } from '@/app/common/events/resource.event';
import type { Document } from '@/domain/entities/document.entity';

type DocumentEventAction = 'created' | 'updated' | 'deleted';

@Injectable()
export class DocumentEventsPublisher {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  publishCreated(document: Document, actorUserId?: string): void {
    this.emit('created', document.id, this.buildPayload(document, actorUserId));
  }

  publishUpdated(document: Document, actorUserId?: string, actorClientId?: string): void {
    this.emit('updated', document.id, this.buildPayload(document, actorUserId, actorClientId));
  }

  publishDeleted(id: string): void {
    this.emit('deleted', id, { id });
  }

  private buildPayload(
    { id, title, revision }: Document,
    actorUserId?: string,
    actorClientId?: string,
  ): Record<string, unknown> {
    return {
      id,
      title,
      revision,
      ...(actorUserId !== undefined ? { actorUserId } : {}),
      ...(actorClientId !== undefined ? { actorClientId } : {}),
    };
  }

  private emit(action: DocumentEventAction, id: string, payload: Record<string, unknown>): void {
    this.eventEmitter.emit(
      `document.${action}`,
      new ResourceEvent('document', id, action, payload),
    );
  }
}
