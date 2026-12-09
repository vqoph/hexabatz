import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Observable, type Subscriber } from 'rxjs';
import type { ResourceEvent } from '@/app/common/events/resource.event';
import { DocumentEventsStreamPort } from '@/app/document/ports/document-events-stream.port';

@Injectable()
export class EventEmitterDocumentEventsStream extends DocumentEventsStreamPort {
  private readonly subscribersByDocument = new Map<string, Set<Subscriber<ResourceEvent>>>();

  stream(documentId: string): Observable<ResourceEvent> {
    return new Observable<ResourceEvent>((subscriber) => {
      const subscribers = this.subscribersByDocument.get(documentId) ?? new Set();
      subscribers.add(subscriber);
      this.subscribersByDocument.set(documentId, subscribers);

      return () => {
        subscribers.delete(subscriber);
        if (subscribers.size === 0) this.subscribersByDocument.delete(documentId);
      };
    });
  }

  // Four listeners for the whole process, not per connection: dispatch only visits the
  // subscribers of the event's document, and EventEmitter2's default maxListeners (10)
  // is never reached however many streams are open. Explicit names rather than a
  // wildcard pattern, which only works when EventEmitterModule enables `wildcard`.
  @OnEvent('document.created')
  @OnEvent('document.updated')
  @OnEvent('document.deleted')
  @OnEvent('document.lock.changed')
  dispatch(event: ResourceEvent): void {
    if (event.resourceName !== 'document') return;
    this.subscribersByDocument.get(event.resourceId)?.forEach((subscriber) => {
      subscriber.next(event);
    });
  }
}
