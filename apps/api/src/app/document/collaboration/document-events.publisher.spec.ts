import type { EventEmitter2 } from '@nestjs/event-emitter';
import { ResourceEvent } from '@/app/common/events/resource.event';
import type { Document } from '@/domain/entities/document.entity';
import { DocumentEventsPublisher } from './document-events.publisher';

describe('DocumentEventsPublisher', () => {
  const document = { id: 'doc-1', title: 'Title', revision: 4 } as Document;
  let eventEmitter: { emit: jest.Mock };
  let publisher: DocumentEventsPublisher;

  beforeEach(() => {
    eventEmitter = { emit: jest.fn() };
    publisher = new DocumentEventsPublisher(eventEmitter as unknown as EventEmitter2);
  });

  it('publishCreated emits document.created with id, title, revision and the actor user', () => {
    publisher.publishCreated(document, 'user-1');

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'document.created',
      new ResourceEvent('document', 'doc-1', 'created', {
        id: 'doc-1',
        title: 'Title',
        revision: 4,
        actorUserId: 'user-1',
      }),
    );
  });

  it('publishUpdated adds the actor client id when provided', () => {
    publisher.publishUpdated(document, 'user-1', 'tab-a');

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'document.updated',
      new ResourceEvent('document', 'doc-1', 'updated', {
        id: 'doc-1',
        title: 'Title',
        revision: 4,
        actorUserId: 'user-1',
        actorClientId: 'tab-a',
      }),
    );
  });

  it('omits actor fields that were not provided', () => {
    publisher.publishUpdated(document);

    const [, event] = eventEmitter.emit.mock.calls[0] as [string, ResourceEvent];
    expect(event.payload).toEqual({ id: 'doc-1', title: 'Title', revision: 4, event: 'updated' });
  });

  it('publishDeleted emits document.deleted with the id only', () => {
    publisher.publishDeleted('doc-1');

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'document.deleted',
      new ResourceEvent('document', 'doc-1', 'deleted', { id: 'doc-1' }),
    );
  });
});
