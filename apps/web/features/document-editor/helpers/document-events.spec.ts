import { describe, expect, it } from 'vitest';
import {
  coerceEventRevision,
  decideLockChangeFromEvent,
  isDocumentAccessLost,
  lockedByOtherFromEvent,
  parseDocumentEventsPayload,
  shouldIgnoreEventsActor,
  shouldRefetchDocumentFromEventsUpdate,
} from './document-events';

const lockEvent = {
  event: 'lock.changed',
  id: 'doc-1',
  revision: 1,
  lockedBy: 'u2',
  lockedAt: '2026-01-01T00:00:00.000Z',
  lockExpiresAt: '2026-01-01T00:01:30.000Z',
} as const;

const releasedLockEvent = {
  ...lockEvent,
  lockedBy: null,
  lockedAt: null,
  lockExpiresAt: null,
} as const;

describe('parseDocumentEventsPayload', () => {
  it('parses updated events', () => {
    expect(
      parseDocumentEventsPayload(
        JSON.stringify({
          event: 'updated',
          id: 'doc-1',
          title: 'Hello',
          revision: 3,
          actorUserId: 'u1',
          actorClientId: 'tab-a',
        }),
      ),
    ).toEqual({
      event: 'updated',
      id: 'doc-1',
      title: 'Hello',
      revision: 3,
      actorUserId: 'u1',
      actorClientId: 'tab-a',
    });
  });

  it('parses lock.changed with nulls on release', () => {
    expect(
      parseDocumentEventsPayload(
        JSON.stringify({ ...releasedLockEvent, actorUserId: 'u2', actorClientId: 'tab-b' }),
      ),
    ).toEqual({ ...releasedLockEvent, actorUserId: 'u2', actorClientId: 'tab-b' });
  });

  it('returns null for ping payloads, invalid JSON, missing fields or unknown events', () => {
    expect(parseDocumentEventsPayload('{}')).toBeNull();
    expect(parseDocumentEventsPayload('{')).toBeNull();
    expect(parseDocumentEventsPayload(JSON.stringify({ event: 'updated', id: 'x' }))).toBeNull();
    expect(
      parseDocumentEventsPayload(JSON.stringify({ event: 'deleted', id: 'x', revision: 1 })),
    ).toBeNull();
  });
});

describe('coerceEventRevision', () => {
  it('accepts finite numbers and numeric strings', () => {
    expect(coerceEventRevision(3)).toBe(3);
    expect(coerceEventRevision('4')).toBe(4);
    expect(coerceEventRevision('')).toBeNull();
    expect(coerceEventRevision(Number.NaN)).toBeNull();
  });
});

describe('shouldIgnoreEventsActor', () => {
  it('ignores only when actorClientId matches this client instance', () => {
    expect(shouldIgnoreEventsActor('tab-a', 'tab-a')).toBe(true);
    expect(shouldIgnoreEventsActor('tab-b', 'tab-a')).toBe(false);
    expect(shouldIgnoreEventsActor(undefined, 'tab-a')).toBe(false);
    expect(shouldIgnoreEventsActor('tab-a', '')).toBe(false);
  });
});

describe('shouldRefetchDocumentFromEventsUpdate', () => {
  const base = {
    eventRevision: 5,
    localRevision: 4,
    isReadOnly: false,
    hasUnsavedChanges: false,
    holdsLock: true,
  };

  it('refetches when server revision is ahead and local is clean', () => {
    expect(shouldRefetchDocumentFromEventsUpdate(base)).toBe(true);
  });

  it('refetches for read-only peers and non-holders even if dirty', () => {
    expect(
      shouldRefetchDocumentFromEventsUpdate({
        ...base,
        isReadOnly: true,
        hasUnsavedChanges: true,
        holdsLock: false,
      }),
    ).toBe(true);
    expect(
      shouldRefetchDocumentFromEventsUpdate({ ...base, hasUnsavedChanges: true, holdsLock: false }),
    ).toBe(true);
  });

  it('does not refetch when the dirty holder would be clobbered', () => {
    expect(shouldRefetchDocumentFromEventsUpdate({ ...base, hasUnsavedChanges: true })).toBe(false);
  });

  it('does not refetch when revision is not ahead', () => {
    expect(shouldRefetchDocumentFromEventsUpdate({ ...base, eventRevision: 4 })).toBe(false);
  });
});

describe('decideLockChangeFromEvent', () => {
  it('marks locked-by-other with the banner DTO', () => {
    expect(decideLockChangeFromEvent(lockEvent)).toEqual({
      type: 'lockedByOther',
      locked: {
        message: 'Document is locked by another user',
        lockedBy: 'u2',
        lockedAt: '2026-01-01T00:00:00.000Z',
        lockExpiresAt: '2026-01-01T00:01:30.000Z',
      },
    });
  });

  it('marks released when lockedBy is null', () => {
    expect(decideLockChangeFromEvent(releasedLockEvent)).toEqual({ type: 'released' });
  });
});

describe('isDocumentAccessLost', () => {
  it('is true for 403 and 404 only', () => {
    expect(isDocumentAccessLost({ status: 403 })).toBe(true);
    expect(isDocumentAccessLost({ status: 404 })).toBe(true);
    expect(isDocumentAccessLost({ status: 500 })).toBe(false);
    expect(isDocumentAccessLost({ status: 'FETCH_ERROR' })).toBe(false);
    expect(isDocumentAccessLost(null)).toBe(false);
  });
});

describe('lockedByOtherFromEvent', () => {
  it('returns null when the lock was released', () => {
    expect(lockedByOtherFromEvent(releasedLockEvent)).toBeNull();
  });
});
