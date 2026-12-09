import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  useAcquireDocumentLockMutation,
  useTakeOverDocumentLockMutation,
  useRenewDocumentLockMutation,
  useReleaseDocumentLockMutation,
} from '@/store/store';
import { useToast } from '@/providers/ToastProvider';
import { useTranslations } from '@/i18n/hooks';
import { LOCK_RENEW_INTERVAL_MS, lockHeldFromError } from '../helpers/document-editor-helpers';

function useDocumentLock(documentId: string) {
  const t = useTranslations();
  const { showToast } = useToast();
  const [acquireLock] = useAcquireDocumentLockMutation();
  const [takeOverLock, { isLoading: isTakingControl }] = useTakeOverDocumentLockMutation();
  const [renewLock] = useRenewDocumentLockMutation();
  const [releaseLock] = useReleaseDocumentLockMutation();

  const [lockedByOther, setLockedByOther] = useState<
    import('@/store/api/generated').DocumentLockedResponseDto | null
  >(null);
  const [holdsLock, setHoldsLock] = useState(false);
  const holdsLockRef = useRef(false);
  const renewTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isReadOnly = lockedByOther !== null;

  const stopRenewLoop = useCallback(() => {
    if (renewTimerRef.current) {
      clearInterval(renewTimerRef.current);
      renewTimerRef.current = null;
    }
  }, []);

  const startRenewLoop = useCallback(() => {
    stopRenewLoop();
    renewTimerRef.current = setInterval(async () => {
      if (!holdsLockRef.current) return;
      try {
        await renewLock({ id: documentId }).unwrap();
      } catch (err: unknown) {
        const held = lockHeldFromError(err);
        if (held) {
          holdsLockRef.current = false;
          setHoldsLock(false);
          setLockedByOther(held);
          stopRenewLoop();
        }
      }
    }, LOCK_RENEW_INTERVAL_MS);
  }, [documentId, renewLock, stopRenewLoop]);

  const acquireOrMarkLocked = useCallback(async () => {
    try {
      await acquireLock({ id: documentId }).unwrap();
      holdsLockRef.current = true;
      setHoldsLock(true);
      setLockedByOther(null);
      startRenewLoop();
    } catch (err: unknown) {
      const held = lockHeldFromError(err);
      holdsLockRef.current = false;
      setHoldsLock(false);
      stopRenewLoop();
      if (held) {
        setLockedByOther(held);
      } else {
        // Soft-fail: stay editable; save may hit 423 later.
        setLockedByOther(null);
      }
    }
  }, [acquireLock, documentId, startRenewLoop, stopRenewLoop]);

  const retryAcquireLock = useCallback(async () => {
    await acquireOrMarkLocked();
  }, [acquireOrMarkLocked]);

  const takeControl = useCallback(async () => {
    const confirmed = window.confirm(
      t('documents.takeControlConfirm') ||
        'Take control of editing? The other user will lose the edit lock.',
    );
    if (!confirmed) return;

    try {
      await takeOverLock({ id: documentId }).unwrap();
      holdsLockRef.current = true;
      setHoldsLock(true);
      setLockedByOther(null);
      startRenewLoop();
    } catch (err: unknown) {
      console.error('Failed to take over document lock:', err);
      showToast('error', t('errors.savingFailed') || 'Error taking control');
    }
  }, [documentId, showToast, startRenewLoop, t, takeOverLock]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        await acquireLock({ id: documentId }).unwrap();
        if (cancelled) return;
        holdsLockRef.current = true;
        setHoldsLock(true);
        setLockedByOther(null);
        startRenewLoop();
      } catch (err: unknown) {
        if (cancelled) return;
        const held = lockHeldFromError(err);
        holdsLockRef.current = false;
        setHoldsLock(false);
        stopRenewLoop();
        if (held) {
          setLockedByOther(held);
        } else {
          // Soft-fail: stay editable; save may hit 423 later.
          setLockedByOther(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      stopRenewLoop();
      if (holdsLockRef.current) {
        holdsLockRef.current = false;
        void releaseLock({ id: documentId });
      }
    };
  }, [acquireLock, documentId, releaseLock, startRenewLoop, stopRenewLoop]);

  // Keep holdsLock readable for debugging / future UI without unused-var noise.
  useEffect(() => {
    holdsLockRef.current = holdsLock;
  }, [holdsLock]);

  return {
    lockedByOther,
    setLockedByOther,
    holdsLock,
    setHoldsLock,
    holdsLockRef,
    renewTimerRef,
    isReadOnly,
    isTakingControl,
    stopRenewLoop,
    startRenewLoop,
    retryAcquireLock,
    takeControl,
  };
}

export type DocumentLockValue = ReturnType<typeof useDocumentLock>;

const DocumentLockContext = createContext<DocumentLockValue | null>(null);

export function useDocumentLockContext(): DocumentLockValue {
  const value = useContext(DocumentLockContext);
  if (value === null) {
    throw new Error('useDocumentLockContext must be used within DocumentLockProvider');
  }
  return value;
}

export function DocumentLockProvider({
  documentId,
  children,
}: {
  documentId: string;
  children: ReactNode;
}) {
  const lock = useDocumentLock(documentId);
  return <DocumentLockContext.Provider value={lock}>{children}</DocumentLockContext.Provider>;
}
