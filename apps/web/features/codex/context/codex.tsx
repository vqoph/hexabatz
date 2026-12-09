import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import type { DocumentCodexDto } from '@/store/api/generated';
import type { CodexFile, DocumentType } from 'ts-shared';
import type { DocumentCodexPublicApi } from '@/lib/codex/document-codex-public-api';
import { createRequiredContext } from '@/lib/platform/createRequiredContext';
import { useDocumentCodex } from '@/features/codex/hooks/useDocumentCodex';

/** Codex state and actions; `setCodex` stays private to session via {@link useDocumentCodexInternals}. */
export type DocumentCodexValue = DocumentCodexPublicApi;

type DocumentCodexOwnedContext = ReturnType<typeof useDocumentCodex> & {
  bindOnCodexPersisted: (fn: (saved: CodexFile) => void) => void;
};

const DocumentCodexOwnedContextRef = createContext<DocumentCodexOwnedContext | null>(null);

const [CodexProviderInner, useDocumentCodexContext] =
  createRequiredContext<DocumentCodexValue>('useDocumentCodexContext');

export { useDocumentCodexContext };

/** Session-only codex mutations and persist callbacks. */
export function useDocumentCodexInternals(): Pick<
  DocumentCodexOwnedContext,
  'setCodex' | 'bindOnCodexPersisted' | 'saveCodexNow' | 'codex'
> {
  const owned = useContext(DocumentCodexOwnedContextRef);
  if (owned === null) {
    throw new Error('useDocumentCodexInternals must be used within DocumentCodexProvider');
  }
  const { setCodex, bindOnCodexPersisted, saveCodexNow, codex } = owned;
  return { setCodex, bindOnCodexPersisted, saveCodexNow, codex };
}

type DocumentCodexProviderProps =
  | {
      /** Storybook / tests: inject a controlled value instead of owning codex state. */
      value: DocumentCodexValue;
      documentId?: never;
      serverCodex?: never;
      documentType?: never;
      revisionRef?: never;
      isReadOnly?: never;
      children: ReactNode;
    }
  | {
      documentId: string;
      serverCodex?: DocumentCodexDto | undefined;
      documentType: DocumentType;
      revisionRef: RefObject<number>;
      /** Document lock read-only flag (from {@link DocumentLockProvider}). */
      isReadOnly: boolean;
      value?: never;
      children: ReactNode;
    };

export function DocumentCodexProvider(props: DocumentCodexProviderProps) {
  if (props.value !== undefined) {
    return <CodexProviderInner value={props.value}>{props.children}</CodexProviderInner>;
  }
  return (
    <OwnedDocumentCodexProvider
      documentId={props.documentId}
      serverCodex={props.serverCodex}
      documentType={props.documentType}
      revisionRef={props.revisionRef}
      isReadOnly={props.isReadOnly}
    >
      {props.children}
    </OwnedDocumentCodexProvider>
  );
}

function OwnedDocumentCodexProvider({
  documentId,
  serverCodex,
  documentType,
  revisionRef,
  isReadOnly,
  children,
}: {
  documentId: string;
  serverCodex: DocumentCodexDto | undefined;
  documentType: DocumentType;
  revisionRef: RefObject<number>;
  isReadOnly: boolean;
  children: ReactNode;
}) {
  const onPersistedRef = useRef<(saved: CodexFile) => void>(() => {});

  const bindOnCodexPersisted = useCallback((fn: (saved: CodexFile) => void) => {
    onPersistedRef.current = fn;
  }, []);

  const codexApi = useDocumentCodex(
    documentId,
    documentType,
    serverCodex,
    isReadOnly,
    revisionRef,
    (saved) => onPersistedRef.current(saved),
  );

  const value = useMemo((): DocumentCodexValue => {
    const { setCodex: _setCodex, ...rest } = codexApi;
    return rest;
  }, [codexApi]);

  const ownedContext = useMemo(
    (): DocumentCodexOwnedContext => ({ ...codexApi, bindOnCodexPersisted }),
    [codexApi, bindOnCodexPersisted],
  );

  return (
    <DocumentCodexOwnedContextRef.Provider value={ownedContext}>
      <CodexProviderInner value={value}>{children}</CodexProviderInner>
    </DocumentCodexOwnedContextRef.Provider>
  );
}
