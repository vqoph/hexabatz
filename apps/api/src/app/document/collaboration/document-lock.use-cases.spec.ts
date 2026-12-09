import { HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ResourceEvent } from '@/app/common/events/resource.event';
import { DocumentLockUseCases, DOCUMENT_LOCK_TTL_MS } from './document-lock.use-cases';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import type { Document } from '@/domain/entities/document.entity';

describe('DocumentLockUseCases', () => {
  let useCases: DocumentLockUseCases;
  let documentRepository: {
    findById: jest.Mock;
    save: jest.Mock;
  };
  let eventEmitter: { emit: jest.Mock };

  const documentId = 'doc-lock-1';
  const userA = 'user-a';
  const userB = 'user-b';

  function makeDocument(overrides: Partial<Document> = {}): Document {
    return {
      id: documentId,
      revision: 1,
      lockedBy: null,
      lockedAt: null,
      lockExpiresAt: null,
      ...overrides,
    } as Document;
  }

  function activeLease(
    holder: string,
    now = new Date(),
    ttlMs = DOCUMENT_LOCK_TTL_MS,
    clientId?: string,
  ): Partial<Document> {
    return {
      lockedBy: holder,
      lockedByClientId: clientId ?? null,
      lockedAt: now,
      lockExpiresAt: new Date(now.getTime() + ttlMs),
    };
  }

  function expectLockChanged(
    document: Document,
    actorUserId: string,
    actorClientId?: string,
  ): void {
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'document.lock.changed',
      expect.any(ResourceEvent),
    );
    const event = eventEmitter.emit.mock.calls.find(
      (call) => call[0] === 'document.lock.changed',
    )?.[1] as ResourceEvent;
    expect(event.topic).toBe(`document/${documentId}`);
    expect(event.payload).toEqual({
      event: 'lock.changed',
      id: documentId,
      revision: document.revision,
      lockedBy: document.lockedBy ?? null,
      lockedAt: document.lockedAt
        ? document.lockedAt instanceof Date
          ? document.lockedAt.toISOString()
          : String(document.lockedAt)
        : null,
      lockExpiresAt: document.lockExpiresAt
        ? document.lockExpiresAt instanceof Date
          ? document.lockExpiresAt.toISOString()
          : String(document.lockExpiresAt)
        : null,
      actorUserId,
      ...(actorClientId !== undefined ? { actorClientId } : {}),
    });
  }

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn(),
      save: jest.fn().mockImplementation(async (doc: Document) => doc),
    };
    eventEmitter = { emit: jest.fn() };
    useCases = new DocumentLockUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      eventEmitter as unknown as EventEmitter2,
    );
  });

  it('acquireLock takes a free lease, persists TTL, and emits lock.changed', async () => {
    const document = makeDocument();
    documentRepository.findById.mockResolvedValue(document);
    const before = Date.now();

    const info = await useCases.acquireLock(documentId, userA, 'client-a');

    expect(info.heldByMe).toBe(true);
    expect(info.lockedBy).toBe(userA);
    expect(document.lockedBy).toBe(userA);
    expect(document.lockedByClientId).toBe('client-a');
    expect(document.lockExpiresAt!.getTime()).toBeGreaterThanOrEqual(
      before + DOCUMENT_LOCK_TTL_MS - 50,
    );
    expect(documentRepository.save).toHaveBeenCalledWith(document);
    expectLockChanged(document, userA, 'client-a');
  });

  it('acquireLock refreshes when same user and same client hold the lease', async () => {
    const document = makeDocument(activeLease(userA, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-a'));
    documentRepository.findById.mockResolvedValue(document);

    const info = await useCases.acquireLock(documentId, userA, 'client-a');

    expect(info.heldByMe).toBe(true);
    expect(document.lockedByClientId).toBe('client-a');
    expect(documentRepository.save).toHaveBeenCalled();
  });

  it('acquireLock throws 423 when same user holds lease from another client', async () => {
    const document = makeDocument(activeLease(userA, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-a'));
    documentRepository.findById.mockResolvedValue(document);

    await expect(useCases.acquireLock(documentId, userA, 'client-b')).rejects.toMatchObject({
      status: HttpStatus.LOCKED,
      response: expect.objectContaining({ lockedBy: userA }),
    });
    expect(documentRepository.save).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('acquireLock refreshes legacy same-user lease without client id', async () => {
    const document = makeDocument(activeLease(userA));
    documentRepository.findById.mockResolvedValue(document);

    const info = await useCases.acquireLock(documentId, userA, 'client-b');

    expect(info.heldByMe).toBe(true);
    expect(document.lockedByClientId).toBe('client-b');
  });

  it('acquireLock throws 423 when held by another user without emitting', async () => {
    const document = makeDocument(activeLease(userB, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-b'));
    documentRepository.findById.mockResolvedValue(document);

    await expect(useCases.acquireLock(documentId, userA, 'client-a')).rejects.toMatchObject({
      status: HttpStatus.LOCKED,
      response: expect.objectContaining({ lockedBy: userB }),
    });
    expect(documentRepository.save).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('acquireLock steals an expired lease and emits lock.changed', async () => {
    const expiredAt = new Date(Date.now() - 1_000);
    const document = makeDocument({
      lockedBy: userB,
      lockedAt: new Date(expiredAt.getTime() - DOCUMENT_LOCK_TTL_MS),
      lockExpiresAt: expiredAt,
    });
    documentRepository.findById.mockResolvedValue(document);

    const info = await useCases.acquireLock(documentId, userA);

    expect(info.lockedBy).toBe(userA);
    expect(document.lockedBy).toBe(userA);
    expectLockChanged(document, userA);
  });

  it('renewLock extends lease for the holder without emitting', async () => {
    const now = new Date();
    const document = makeDocument(activeLease(userA, now, 10_000, 'client-a'));
    documentRepository.findById.mockResolvedValue(document);

    const info = await useCases.renewLock(documentId, userA, 'client-a');

    expect(info.heldByMe).toBe(true);
    expect(document.lockExpiresAt!.getTime()).toBeGreaterThanOrEqual(
      Date.now() + DOCUMENT_LOCK_TTL_MS - 50,
    );
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('renewLock throws 423 when held by another user', async () => {
    const document = makeDocument(activeLease(userB, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-b'));
    documentRepository.findById.mockResolvedValue(document);

    await expect(useCases.renewLock(documentId, userA, 'client-a')).rejects.toBeInstanceOf(
      HttpException,
    );
  });

  it('renewLock throws 423 when same user renews from another client', async () => {
    const document = makeDocument(activeLease(userA, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-a'));
    documentRepository.findById.mockResolvedValue(document);

    await expect(useCases.renewLock(documentId, userA, 'client-b')).rejects.toMatchObject({
      status: HttpStatus.LOCKED,
      response: expect.objectContaining({ lockedBy: userA }),
    });
  });

  it('takeOverLock steals an active lease and emits lock.changed', async () => {
    const document = makeDocument(activeLease(userB, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-b'));
    documentRepository.findById.mockResolvedValue(document);

    const info = await useCases.takeOverLock(documentId, userA, 'client-a');

    expect(info.lockedBy).toBe(userA);
    expect(document.lockedBy).toBe(userA);
    expect(document.lockedByClientId).toBe('client-a');
    expect(documentRepository.save).toHaveBeenCalledWith(document);
    expectLockChanged(document, userA, 'client-a');
  });

  it('releaseLock clears lease for the holder and emits lock.changed', async () => {
    const document = makeDocument(activeLease(userA, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-a'));
    documentRepository.findById.mockResolvedValue(document);

    await useCases.releaseLock(documentId, userA, 'client-a');

    expect(document.lockedBy).toBeNull();
    expect(document.lockedByClientId).toBeNull();
    expect(document.lockedAt).toBeNull();
    expect(document.lockExpiresAt).toBeNull();
    expectLockChanged(document, userA, 'client-a');
  });

  it('releaseLock throws 423 when held by another user without emitting', async () => {
    const document = makeDocument(activeLease(userB, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-b'));
    documentRepository.findById.mockResolvedValue(document);

    await expect(useCases.releaseLock(documentId, userA, 'client-a')).rejects.toMatchObject({
      status: HttpStatus.LOCKED,
    });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('ensureLockForWrite returns true when taking a free lease', () => {
    const free = makeDocument();
    expect(useCases.ensureLockForWrite(free, userA)).toBe(true);
    expect(free.lockedBy).toBe(userA);
    expect(free.lockExpiresAt).toBeInstanceOf(Date);
  });

  it('ensureLockForWrite returns false when caller already holds the lease', () => {
    const held = makeDocument(activeLease(userA, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-a'));
    expect(useCases.ensureLockForWrite(held, userA, 'client-a')).toBe(false);
    expect(held.lockedBy).toBe(userA);
  });

  it('ensureLockForWrite rejects other users', () => {
    const heldByOther = makeDocument(
      activeLease(userB, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-b'),
    );
    expect(() => useCases.ensureLockForWrite(heldByOther, userA, 'client-a')).toThrow(
      HttpException,
    );
  });

  it('ensureLockForWrite rejects same user on another client', () => {
    const held = makeDocument(activeLease(userA, new Date(), DOCUMENT_LOCK_TTL_MS, 'client-a'));
    expect(() => useCases.ensureLockForWrite(held, userA, 'client-b')).toThrow(HttpException);
  });

  it('throws NotFound when document is missing', async () => {
    documentRepository.findById.mockResolvedValue(null);
    await expect(useCases.acquireLock(documentId, userA)).rejects.toBeInstanceOf(NotFoundException);
  });
});
