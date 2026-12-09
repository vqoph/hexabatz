import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { resolveApiUrl } from '@/lib/platform/api-url';
import { getOrCreateClientId } from '@/lib/platform/client-id';
import type { AppDispatch } from '@/store/store';
import { enhancedApi } from '@/store/api/generated';
import {
  decideLockChangeFromEvent,
  isDocumentAccessLost,
  parseDocumentEventsPayload,
  shouldIgnoreEventsActor,
  shouldRefetchDocumentFromEventsUpdate,
} from '../helpers/document-events';
import type { DocumentLockValue } from '../context/lock';
import type { DocumentWorkingCopyState } from './useDocumentWorkingCopy';

const RECONNECT_BASE_MS = 2_000;
const RECONNECT_MAX_MS = 30_000;

export type UseDocumentEventsParams = {
  documentId: string;
  currentUserId: string;
  lock: DocumentLockValue;
  workingCopy: Pick<DocumentWorkingCopyState, 'revisionRef' | 'applyRemoteDocument'>;
  hasUnsavedChanges: boolean;
};

/**
 * Subscribe to the document events stream (SSE) for lock + revision hints.
 * Auth rides on the httpOnly session cookie (`withCredentials`); the access JWT is
 * not readable from JS. No-op when `documentId` or `currentUserId` is missing.
 */
export function useDocumentEvents({
  documentId,
  currentUserId,
  lock,
  workingCopy,
  hasUnsavedChanges,
}: UseDocumentEventsParams): void {
  const {
    isReadOnly,
    holdsLockRef,
    setHoldsLock,
    setLockedByOther,
    stopRenewLoop,
    retryAcquireLock,
  } = lock;
  const { revisionRef, applyRemoteDocument } = workingCopy;

  const dispatch = useDispatch<AppDispatch>();

  const isReadOnlyRef = useRef(isReadOnly);
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  const retryAcquireLockRef = useRef(retryAcquireLock);
  const stopRenewLoopRef = useRef(stopRenewLoop);
  const setHoldsLockRef = useRef(setHoldsLock);
  const setLockedByOtherRef = useRef(setLockedByOther);
  const applyRemoteDocumentRef = useRef(applyRemoteDocument);

  useEffect(() => {
    isReadOnlyRef.current = isReadOnly;
  }, [isReadOnly]);
  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);
  useEffect(() => {
    retryAcquireLockRef.current = retryAcquireLock;
  }, [retryAcquireLock]);
  useEffect(() => {
    stopRenewLoopRef.current = stopRenewLoop;
  }, [stopRenewLoop]);
  useEffect(() => {
    setHoldsLockRef.current = setHoldsLock;
  }, [setHoldsLock]);
  useEffect(() => {
    setLockedByOtherRef.current = setLockedByOther;
  }, [setLockedByOther]);
  useEffect(() => {
    applyRemoteDocumentRef.current = applyRemoteDocument;
  }, [applyRemoteDocument]);

  useEffect(() => {
    if (!documentId || !currentUserId) return;

    const url = resolveApiUrl(`/api/documents/${encodeURIComponent(documentId)}/events`);
    const localClientId = getOrCreateClientId();
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let reconnectAttempt = 0;
    let hasOpened = false;

    // Resolves to false when the document is no longer reachable (403 / 404).
    const refetchAndApplyRemoteDocument = async (): Promise<boolean> => {
      try {
        const doc = await dispatch(
          enhancedApi.endpoints.getDocument.initiate(documentId, { forceRefetch: true }),
        ).unwrap();
        if (!stopped) applyRemoteDocumentRef.current(doc);
        return true;
      } catch (error) {
        // Otherwise soft-fail: the next event or lock retry can try again.
        return !isDocumentAccessLost(error);
      }
    };

    const handleMessage = (data: string) => {
      const payload = parseDocumentEventsPayload(data);
      if (!payload || payload.id !== documentId) return;
      if (shouldIgnoreEventsActor(payload.actorClientId, localClientId)) return;

      if (payload.event === 'lock.changed') {
        // Self-echoes already filtered; any remaining lock.changed is from another
        // client (other user or same user in another tab).
        const decision = decideLockChangeFromEvent(payload);
        if (decision.type === 'lockedByOther') {
          holdsLockRef.current = false;
          setHoldsLockRef.current(false);
          stopRenewLoopRef.current();
          setLockedByOtherRef.current(decision.locked);
          // Peer is read-only immediately — keep ref in sync before a same-tick `updated`.
          isReadOnlyRef.current = true;
          return;
        }
        holdsLockRef.current = false;
        setHoldsLockRef.current(false);
        stopRenewLoopRef.current();
        setLockedByOtherRef.current(null);
        isReadOnlyRef.current = false;
        void retryAcquireLockRef.current();
        return;
      }

      // created / updated — revision hint only; body comes from forced GET.
      if (
        shouldRefetchDocumentFromEventsUpdate({
          eventRevision: payload.revision,
          localRevision: revisionRef.current,
          isReadOnly: isReadOnlyRef.current,
          hasUnsavedChanges: hasUnsavedChangesRef.current,
          holdsLock: holdsLockRef.current,
        })
      ) {
        void refetchAndApplyRemoteDocument();
      }
    };

    // CLOSED means the server refused the stream (non-200). Refetching through RTK
    // refreshes an expired session and tells whether the document is still reachable.
    async function reconnectAfterRefusal() {
      const reachable = await refetchAndApplyRemoteDocument();
      if (stopped || !reachable) return;
      const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** reconnectAttempt);
      reconnectAttempt += 1;
      retryTimer = setTimeout(connect, delay);
    }

    function connect() {
      const stream = new EventSource(url, { withCredentials: true });
      source = stream;

      stream.onopen = () => {
        reconnectAttempt = 0;
        const isReconnect = hasOpened;
        hasOpened = true;

        // Events may have been missed while disconnected: resync document and lock state.
        void refetchAndApplyRemoteDocument();
        if (isReconnect && !holdsLockRef.current) {
          void retryAcquireLockRef.current();
        }
      };
      stream.onmessage = (message) => handleMessage(message.data);
      stream.onerror = () => {
        // While CONNECTING the browser is already retrying a dropped connection itself.
        if (stream.readyState !== EventSource.CLOSED) return;
        void reconnectAfterRefusal();
      };
    }

    connect();

    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      source?.close();
    };
  }, [currentUserId, dispatch, documentId, holdsLockRef, revisionRef]);
}
