import type { Observable } from 'rxjs';
import type { ResourceEvent } from '@/app/common/events/resource.event';

export abstract class DocumentEventsStreamPort {
  /** Live events of one document. Unsubscribing releases the subscription. */
  abstract stream(documentId: string): Observable<ResourceEvent>;
}
