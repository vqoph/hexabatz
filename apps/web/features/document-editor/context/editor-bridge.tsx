import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import type { DocumentEditorApi, EditorBridgeValue } from '@/lib/document-editor/public-types';
import { useDocumentShellContext } from './shell';
import { createRequiredContext } from '@/lib/platform/createRequiredContext';

export type { EditorBridgeValue };

type EditorBridgeOwnedContext = EditorBridgeValue & {
  editorApiRef: RefObject<DocumentEditorApi | null>;
};

const EditorBridgeOwnedContextRef = createContext<EditorBridgeOwnedContext | null>(null);

/** Wired from under DocumentShellProvider (session sits above shell in the interim tree). */
const OnBeforeScrollRefContext = createContext<RefObject<(() => void) | undefined> | null>(null);

const [BridgeProviderInner, useEditorBridgeContext] =
  createRequiredContext<EditorBridgeValue>('useEditorBridgeContext');

export { useEditorBridgeContext };

/** Imperative refs owned by EditorBridgeProvider — for save/notes wiring. */
export function useEditorBridgeInternals(): Pick<EditorBridgeOwnedContext, 'editorApiRef'> {
  const owned = useContext(EditorBridgeOwnedContextRef);
  if (owned === null) {
    throw new Error('useEditorBridgeInternals must be used within EditorBridgeProvider');
  }
  return { editorApiRef: owned.editorApiRef };
}

type UseEditorBridgeOptions = {
  /** Called before outline/citation navigation (e.g. close mobile nav). */
  onBeforeScroll?: () => void;
};

function useEditorBridge(options: UseEditorBridgeOptions = {}) {
  const { onBeforeScroll } = options;
  const editorApiRef = useRef<DocumentEditorApi | null>(null);

  const registerEditorApi = useCallback((api: DocumentEditorApi | null) => {
    editorApiRef.current = api;
  }, []);

  /**
   * Outline click: stay in the current editor mode and navigate there.
   * Visual → TipTap chapter / heading / note. Source → CM6 handle line scroll.
   */
  const scrollToLine = useCallback(
    (line: number) => {
      if (line < 1) return;
      onBeforeScroll?.();
      editorApiRef.current?.scrollToLine(line);
    },
    [onBeforeScroll],
  );

  const value = useMemo(
    (): EditorBridgeValue => ({ registerEditorApi, scrollToLine }),
    [registerEditorApi, scrollToLine],
  );

  return { editorApiRef, value };
}

type EditorBridgeProviderProps = {
  /** Storybook / tests: inject a controlled value instead of using owned register APIs. */
  value?: EditorBridgeValue;
  children: ReactNode;
};

/**
 * Owns editor API refs. Render {@link EditorBridgeShellScrollBinder} under
 * DocumentShellProvider so outline scroll closes the mobile nav.
 */
export function EditorBridgeProvider({
  value: valueOverride,
  children,
}: EditorBridgeProviderProps) {
  const onBeforeScrollRef = useRef<(() => void) | undefined>(undefined);
  const onBeforeScroll = useCallback(() => {
    onBeforeScrollRef.current?.();
  }, []);
  const owned = useEditorBridge({ onBeforeScroll });
  const value = valueOverride ?? owned.value;
  const ownedContext = useMemo(
    (): EditorBridgeOwnedContext => ({
      ...value,
      editorApiRef: owned.editorApiRef,
    }),
    [value, owned.editorApiRef],
  );
  return (
    <OnBeforeScrollRefContext.Provider value={onBeforeScrollRef}>
      <EditorBridgeOwnedContextRef.Provider value={ownedContext}>
        <BridgeProviderInner value={value}>{children}</BridgeProviderInner>
      </EditorBridgeOwnedContextRef.Provider>
    </OnBeforeScrollRefContext.Provider>
  );
}

/** Mount inside DocumentShellProvider (interim provider order: bridge wraps session). */
export function EditorBridgeShellScrollBinder() {
  const { closeMobileNav } = useDocumentShellContext();
  const onBeforeScrollRef = useContext(OnBeforeScrollRefContext);
  useEffect(() => {
    if (onBeforeScrollRef === null) {
      return;
    }
    onBeforeScrollRef.current = closeMobileNav;
    return () => {
      onBeforeScrollRef.current = undefined;
    };
  }, [closeMobileNav, onBeforeScrollRef]);
  return null;
}
