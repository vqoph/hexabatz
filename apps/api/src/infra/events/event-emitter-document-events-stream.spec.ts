import { ResourceEvent } from '@/app/common/events/resource.event';
import { EventEmitterDocumentEventsStream } from './event-emitter-document-events-stream';

describe('EventEmitterDocumentEventsStream', () => {
  const updated = (documentId: string) =>
    new ResourceEvent('document', documentId, 'updated', { id: documentId, revision: 2 });

  it('delivers an event only to the subscribers of its document', () => {
    const stream = new EventEmitterDocumentEventsStream();
    const docA = jest.fn();
    const docB = jest.fn();
    stream.stream('doc-a').subscribe(docA);
    stream.stream('doc-b').subscribe(docB);

    const event = updated('doc-a');
    stream.dispatch(event);

    expect(docA).toHaveBeenCalledWith(event);
    expect(docB).not.toHaveBeenCalled();
  });

  it('ignores events of other resources that share the document id', () => {
    const stream = new EventEmitterDocumentEventsStream();
    const received = jest.fn();
    stream.stream('doc-a').subscribe(received);

    stream.dispatch(new ResourceEvent('user', 'doc-a', 'updated', { id: 'doc-a' }));

    expect(received).not.toHaveBeenCalled();
  });

  it('stops delivering after unsubscribe without affecting other subscribers', () => {
    const stream = new EventEmitterDocumentEventsStream();
    const first = jest.fn();
    const second = jest.fn();
    const subscription = stream.stream('doc-a').subscribe(first);
    stream.stream('doc-a').subscribe(second);

    subscription.unsubscribe();
    stream.dispatch(updated('doc-a'));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
