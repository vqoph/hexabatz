import { Subject } from 'rxjs';
import { ResourceEvent } from '@/app/common/events/resource.event';
import {
  DOCUMENT_EVENTS_HEARTBEAT_MS,
  documentEventsSse$,
  type DocumentSseMessage,
} from './document-events-sse';

describe('documentEventsSse$', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function openStream() {
    const events$ = new Subject<ResourceEvent>();
    const messages: DocumentSseMessage[] = [];
    const subscription = documentEventsSse$(events$).subscribe((m) => messages.push(m));
    jest.advanceTimersByTime(0);
    return { events$, messages, subscription };
  }

  it('streams document events as default SSE data messages', () => {
    const { events$, messages, subscription } = openStream();
    const event = new ResourceEvent('document', 'doc-1', 'updated', { id: 'doc-1', revision: 2 });

    events$.next(event);

    expect(messages).toContainEqual({ data: event.payload });
    subscription.unsubscribe();
  });

  it('sends a ping at once, then one every heartbeat interval', () => {
    const { messages, subscription } = openStream();
    const pings = () => messages.filter((m) => 'type' in m && m.type === 'ping').length;

    expect(pings()).toBe(1);
    jest.advanceTimersByTime(DOCUMENT_EVENTS_HEARTBEAT_MS);
    expect(pings()).toBe(2);
    subscription.unsubscribe();
  });
});
