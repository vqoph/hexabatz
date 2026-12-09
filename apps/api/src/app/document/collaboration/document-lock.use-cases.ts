import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Document } from '@/domain/entities/document.entity';
import { ResourceEvent } from '@/app/common/events/resource.event';
import { DocumentRepositoryPort } from '../ports/document.repository.port';

/** Edit lease TTL — clients should renew while the editor is open. */
export const DOCUMENT_LOCK_TTL_MS = 90_000;

/** Structured 423 payload when another session holds the edit lease. */
export interface DocumentLockHeld {
  message: string;
  lockedBy: string;
  lockedAt?: string;
  lockExpiresAt: string;
}

export interface DocumentLockInfo {
  documentId: string;
  lockedBy: string;
  lockedAt: string;
  lockExpiresAt: string;
  heldByMe: boolean;
}

@Injectable()
export class DocumentLockUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Acquire (or refresh) an edit lease for this user + client.
   * - Free / expired lease → take it.
   * - Same user + same client (or legacy lease without client id) → refresh.
   * - Same user + different client, or another user → 423 (use take-over to steal).
   */
  async acquireLock(id: string, userId: string, actorClientId?: string): Promise<DocumentLockInfo> {
    const document = await this.requireDocument(id);
    const now = new Date();

    if (
      this.isLockActive(document, now) &&
      !this.canCallerUseLease(document, userId, actorClientId)
    ) {
      throw this.lockHeldException(document);
    }

    this.applyLease(document, userId, now, actorClientId);
    await this.documentRepository.save(document);
    this.publishLockChanged(document, userId, actorClientId);
    return this.toLockInfo(document, userId, actorClientId);
  }

  /**
   * Force-steal the edit lease from whoever holds it.
   * The previous holder loses write access on their next renew/save.
   */
  async takeOverLock(
    id: string,
    userId: string,
    actorClientId?: string,
  ): Promise<DocumentLockInfo> {
    const document = await this.requireDocument(id);
    this.applyLease(document, userId, new Date(), actorClientId);
    await this.documentRepository.save(document);
    this.publishLockChanged(document, userId, actorClientId);
    return this.toLockInfo(document, userId, actorClientId);
  }

  /** Extend an existing lease held by this user + client. Does not publish lock.changed. */
  async renewLock(id: string, userId: string, actorClientId?: string): Promise<DocumentLockInfo> {
    const document = await this.requireDocument(id);
    this.assertLockHeldBy(document, userId, actorClientId);
    this.applyLease(document, userId, new Date(), actorClientId);
    await this.documentRepository.save(document);
    return this.toLockInfo(document, userId, actorClientId);
  }

  /** Release lease — only the holder (user + client) can release. */
  async releaseLock(id: string, userId: string, actorClientId?: string): Promise<void> {
    const document = await this.requireDocument(id);
    const now = new Date();

    if (!this.isLockActive(document, now)) {
      this.clearLease(document);
      await this.documentRepository.save(document);
      this.publishLockChanged(document, userId, actorClientId);
      return;
    }

    if (!this.canCallerUseLease(document, userId, actorClientId)) {
      throw this.lockHeldException(document);
    }

    this.clearLease(document);
    await this.documentRepository.save(document);
    this.publishLockChanged(document, userId, actorClientId);
  }

  private async requireDocument(id: string): Promise<Document> {
    const document = await this.documentRepository.findById(id);
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }

  private isLockActive(document: Document, now: Date = new Date()): boolean {
    if (!document.lockedBy || !document.lockExpiresAt) return false;
    const expires =
      document.lockExpiresAt instanceof Date
        ? document.lockExpiresAt
        : new Date(document.lockExpiresAt);
    return expires.getTime() > now.getTime();
  }

  /**
   * Whether this caller may refresh / write / release an active lease.
   * Legacy leases without `lockedByClientId` remain usable by any client of that user
   * (so older rows keep working until the next acquire stamps a client id).
   */
  private canCallerUseLease(document: Document, userId: string, actorClientId?: string): boolean {
    if (document.lockedBy !== userId) return false;
    const leaseClient = document.lockedByClientId;
    if (!leaseClient) return true;
    return actorClientId !== undefined && actorClientId === leaseClient;
  }

  private assertLockHeldBy(document: Document, userId: string, actorClientId?: string): void {
    const now = new Date();
    if (
      this.isLockActive(document, now) &&
      this.canCallerUseLease(document, userId, actorClientId)
    ) {
      return;
    }
    if (this.isLockActive(document, now) && document.lockedBy !== userId) {
      throw this.lockHeldException(document);
    }
    if (this.isLockActive(document, now)) {
      // Same user, different client (or missing client id on the caller).
      throw this.lockHeldException(document);
    }
    throw new HttpException(
      {
        message: 'Document is not locked by you — acquire the edit lock first',
        lockedBy: document.lockedBy ?? null,
        lockExpiresAt: document.lockExpiresAt ? this.toIso(document.lockExpiresAt) : null,
      },
      HttpStatus.LOCKED,
    );
  }

  /**
   * For PUT: take lease if free/ours; 423 if held by another user or another client.
   * @returns true when the active holder changed (publish lock.changed after a successful write).
   */
  ensureLockForWrite(document: Document, userId: string, actorClientId?: string): boolean {
    const now = new Date();
    if (
      this.isLockActive(document, now) &&
      !this.canCallerUseLease(document, userId, actorClientId)
    ) {
      throw this.lockHeldException(document);
    }
    const previousHolder = this.isLockActive(document, now) ? document.lockedBy : null;
    this.applyLease(document, userId, now, actorClientId);
    return previousHolder !== userId;
  }

  /** Publish lock.changed after a successful write that took a new lease. */
  publishLockChanged(document: Document, actorUserId: string, actorClientId?: string): void {
    this.eventEmitter.emit(
      'document.lock.changed',
      new ResourceEvent('document', document.id, 'lock.changed', {
        event: 'lock.changed',
        id: document.id,
        revision: document.revision,
        lockedBy: document.lockedBy ?? null,
        lockedAt: document.lockedAt ? this.toIso(document.lockedAt) : null,
        lockExpiresAt: document.lockExpiresAt ? this.toIso(document.lockExpiresAt) : null,
        actorUserId,
        ...(actorClientId !== undefined ? { actorClientId } : {}),
      }),
    );
  }

  private applyLease(
    document: Document,
    userId: string,
    now: Date = new Date(),
    actorClientId?: string,
  ): void {
    document.lockedBy = userId;
    document.lockedByClientId = actorClientId ?? null;
    document.lockedAt = now;
    document.lockExpiresAt = new Date(now.getTime() + DOCUMENT_LOCK_TTL_MS);
  }

  private clearLease(document: Document): void {
    document.lockedBy = null;
    document.lockedByClientId = null;
    document.lockedAt = null;
    document.lockExpiresAt = null;
  }

  private lockHeldException(document: Document): HttpException {
    const payload: DocumentLockHeld = {
      message: 'Document is locked by another user',
      lockedBy: document.lockedBy!,
      lockedAt: document.lockedAt ? this.toIso(document.lockedAt) : undefined,
      lockExpiresAt: this.toIso(document.lockExpiresAt!),
    };
    return new HttpException(payload, HttpStatus.LOCKED);
  }

  private toLockInfo(document: Document, userId: string, actorClientId?: string): DocumentLockInfo {
    return {
      documentId: document.id,
      lockedBy: document.lockedBy!,
      lockedAt: this.toIso(document.lockedAt!),
      lockExpiresAt: this.toIso(document.lockExpiresAt!),
      heldByMe: this.canCallerUseLease(document, userId, actorClientId),
    };
  }

  private toIso(value: Date | string): string {
    if (value instanceof Date) return value.toISOString();
    return String(value);
  }
}
