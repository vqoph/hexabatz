import type { DocumentLockedResponseDto } from '@/store/api/generated';

/** Minimal payload shapes streamed by `GET /api/documents/:id/events`. */
export type DocumentEventsContentEvent = {
  event: 'created' | 'updated';
  id: string;
  title?: string;
  revision: number;
  actorUserId?: string;
  actorClientId?: string;
};

export type DocumentEventsLockEvent = {
  event: 'lock.changed';
  id: string;
  revision: number;
  lockedBy: string | null;
  lockedAt: string | null;
  lockExpiresAt: string | null;
  actorUserId?: string;
  actorClientId?: string;
};

export type DocumentEventsPayload = DocumentEventsContentEvent | DocumentEventsLockEvent;

/** Coerce JSON revision (number or numeric string) — reject non-finite values. */
export function coerceEventRevision(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function parseDocumentEventsPayload(raw: string): DocumentEventsPayload | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const data = parsed as Record<string, unknown>;
  const event = data.event;
  const id = data.id;
  const revision = coerceEventRevision(data.revision);

  if (typeof id !== 'string' || revision === null) {
    return null;
  }

  const actorUserId = typeof data.actorUserId === 'string' ? data.actorUserId : undefined;
  const actorClientId = typeof data.actorClientId === 'string' ? data.actorClientId : undefined;

  if (event === 'created' || event === 'updated') {
    return {
      event,
      id,
      revision,
      title: typeof data.title === 'string' ? data.title : undefined,
      actorUserId,
      actorClientId,
    };
  }

  if (event === 'lock.changed') {
    return {
      event,
      id,
      revision,
      lockedBy: typeof data.lockedBy === 'string' ? data.lockedBy : null,
      lockedAt: typeof data.lockedAt === 'string' ? data.lockedAt : null,
      lockExpiresAt: typeof data.lockExpiresAt === 'string' ? data.lockExpiresAt : null,
      actorUserId,
      actorClientId,
    };
  }

  return null;
}

/** Ignore only events produced by this browser tab / client instance (not same user). */
export function shouldIgnoreEventsActor(
  actorClientId: string | undefined,
  localClientId: string,
): boolean {
  return actorClientId !== undefined && localClientId.length > 0 && actorClientId === localClientId;
}

/**
 * Whether an `updated`/`created` event should trigger getDocument refetch.
 * Non-holders and read-only peers always refetch when the server revision is ahead
 * (server wins, even if the peer view is dirty). Dirty lock holders do not
 * (If-Match / local edits win until save). Rehydrate after fetch is gated by
 * {@link shouldRehydrateEditorFromServer}.
 */
export function shouldRefetchDocumentFromEventsUpdate(options: {
  eventRevision: number;
  localRevision: number;
  isReadOnly: boolean;
  hasUnsavedChanges: boolean;
  holdsLock: boolean;
}): boolean {
  const { eventRevision, localRevision, isReadOnly, hasUnsavedChanges, holdsLock } = options;
  if (eventRevision <= localRevision) return false;
  if (isReadOnly || !holdsLock) return true;
  return !hasUnsavedChanges;
}

/**
 * Lock decision after self-echo filtering (`actorClientId`).
 * Any non-null `lockedBy` means another client holds the lease — including the
 * same user in another tab — so the peer must become read-only.
 */
export type LockChangeDecision =
  { type: 'lockedByOther'; locked: DocumentLockedResponseDto } | { type: 'released' };

export function decideLockChangeFromEvent(payload: DocumentEventsLockEvent): LockChangeDecision {
  if (payload.lockedBy === null) return { type: 'released' };
  const locked = lockedByOtherFromEvent(payload);
  if (!locked) return { type: 'released' };
  return { type: 'lockedByOther', locked };
}

/** RTK query errors expose the HTTP status; 403 / 404 mean the document is no longer reachable. */
export function isDocumentAccessLost(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('status' in error)) return false;
  return error.status === 403 || error.status === 404;
}

export function lockedByOtherFromEvent(
  payload: DocumentEventsLockEvent,
): DocumentLockedResponseDto | null {
  if (payload.lockedBy === null) return null;
  return {
    message: 'Document is locked by another user',
    lockedBy: payload.lockedBy,
    lockedAt: payload.lockedAt ?? undefined,
    lockExpiresAt: payload.lockExpiresAt ?? '',
  };
}
