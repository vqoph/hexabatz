import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type RefObject,
} from 'react';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Annotation, Compartment, EditorState, Transaction } from '@codemirror/state';
import { EditorView, drawSelection, keymap, placeholder as placeholderExt } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import clsx from 'clsx';
import {
  SOURCE_EDITOR_FONT_SIZE_PX,
  SOURCE_EDITOR_LINE_HEIGHT_PX,
  SOURCE_EDITOR_PADDING_PX,
} from '@/lib/editor/source-editor-metrics';
import { findDecorationsExtension } from '../find/documentFindDecorations';
import { minimalTextChange } from '../hooks/source/minimalTextChange';
import {
  createSourceEditorHandle,
  type SourceEditorHandle,
} from '../hooks/source/sourceEditorHandle';

/** Marks a doc update that came from the controlled `value` prop (not user typing). */
export const externalSyncAnnotation = Annotation.define<true>();

const BODY_FONT =
  'var(--document-body-font, var(--font-lora, Lora), Georgia, "Times New Roman", Times, serif)';

const CARET_BLINK_MS = 1050;

/** Theme-token markdown marks — readable in light and dark. */
const sourceHighlightStyle = HighlightStyle.define([
  { tag: t.heading, fontWeight: '700' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, color: 'var(--color-accent)' },
  { tag: t.url, color: 'var(--color-text-muted)' },
  { tag: t.monospace, fontFamily: 'var(--font-mono, ui-monospace, monospace)' },
  { tag: t.meta, color: 'var(--color-text-muted)' },
  { tag: t.comment, color: 'var(--color-text-muted)' },
  { tag: t.processingInstruction, color: 'var(--color-text-muted)' },
  { tag: t.punctuation, color: 'var(--color-text-muted)' },
]);

/** Caret, selection, and typography — pane/canvas layout lives in `editor-source.css`. */
function buildThemeExtension(minHeightPx: number) {
  const pad = `${SOURCE_EDITOR_PADDING_PX}px`;
  return {
    '&': {
      height: 'auto',
      minHeight: `${minHeightPx}px`,
      color: 'var(--color-text-primary)',
      fontFamily: BODY_FONT,
      fontSize: `${SOURCE_EDITOR_FONT_SIZE_PX}px`,
      lineHeight: `${SOURCE_EDITOR_LINE_HEIGHT_PX}px`,
    },
    '&.cm-focused': {
      outline: 'none',
    },
    // Canvas (`.document-source-canvas`) is the only scroller.
    '.cm-scroller': {
      overflow: 'visible',
      fontFamily: 'inherit',
      lineHeight: 'inherit',
    },
    '.cm-content': {
      fontFamily: 'inherit',
      fontSize: 'inherit',
      lineHeight: 'inherit',
      padding: pad,
      caretColor: 'transparent',
    },
    '.cm-line': {
      padding: '0',
    },
    '.cm-cursor': {
      borderLeftColor: 'var(--color-accent)',
      borderLeftWidth: '2px',
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
      background: 'var(--selection-bg)',
    },
    '.cm-selectionBackground': {
      background: 'var(--selection-bg)',
    },
    '.cm-placeholder': {
      color: 'var(--color-text-muted)',
      fontFamily: 'inherit',
      fontStyle: 'normal',
    },
  };
}

function readOnlyExtensions(readOnly: boolean) {
  return [EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)];
}

function readDocumentThemeDark(): boolean {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function subscribeDocumentTheme(onStoreChange: () => void): () => void {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
}

function useDocumentThemeDark(): boolean {
  return useSyncExternalStore(subscribeDocumentTheme, readDocumentThemeDark, () => false);
}

function caretBlinkRateMs(): number {
  if (typeof window === 'undefined') return CARET_BLINK_MS;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : CARET_BLINK_MS;
}

export type SourceEditorProps = {
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Allows scroll/selection but blocks edits (preferred for lock read-only). */
  readOnly?: boolean;
  minHeight?: number;
  /** Converted to minHeight when `minHeight` is omitted (≈ rows × line-height). */
  rows?: number;
  className?: string;
  /** Applied to the wrapper div (e.g. min-h-full so the editor can grow with content). */
  wrapperClassName?: string;
  style?: CSSProperties;
  /** Fired once the CM6 view is ready (and again if the view is recreated). */
  onReady?: (handle: SourceEditorHandle) => void;
  /**
   * Optional ref updated with the same handle as `onReady`.
   */
  editorRef?: RefObject<SourceEditorHandle | null>;
};

/**
 * CodeMirror 6 source-mode editor: single DOM for glyphs, selection, and caret.
 * Soft-wrap + serif body metrics match the visual writing column.
 * Dark mode follows `html[data-theme]` (app ThemeProvider / Storybook toolbar).
 */
export function SourceEditor({
  value,
  onChange,
  placeholder = 'Start writing…',
  disabled = false,
  readOnly = false,
  minHeight,
  rows = 8,
  className,
  wrapperClassName,
  style,
  onReady,
  editorRef,
}: SourceEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const editorRefProp = useRef(editorRef);
  const lastEmittedRef = useRef(value);
  const skipInitialReadOnlyRef = useRef(true);
  const skipInitialPlaceholderRef = useRef(true);
  const skipInitialThemeRef = useRef(true);
  const isDark = useDocumentThemeDark();

  const calculatedMinHeight = minHeight ?? rows * SOURCE_EDITOR_LINE_HEIGHT_PX;

  // Stable CM compartments — useState lazy init avoids ref reads during render.
  const [readOnlyCompartment] = useState(() => new Compartment());
  const [placeholderCompartment] = useState(() => new Compartment());
  const [themeCompartment] = useState(() => new Compartment());

  const emitChange = useEffectEvent((next: string) => {
    onChange?.(next);
  });
  const notifyReady = useEffectEvent((handle: SourceEditorHandle) => {
    onReady?.(handle);
  });

  useEffect(() => {
    editorRefProp.current = editorRef;
  }, [editorRef]);

  // Mount / destroy the EditorView once per host lifetime.
  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return;

    const updateListener = EditorView.updateListener.of((update) => {
      if (!update.docChanged) return;
      if (update.transactions.some((tr) => tr.annotation(externalSyncAnnotation) === true)) {
        return;
      }
      const next = update.state.doc.toString();
      if (next === lastEmittedRef.current) return;
      lastEmittedRef.current = next;
      emitChange(next);
    });

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: lastEmittedRef.current,
        extensions: [
          markdown({ base: markdownLanguage }),
          history(),
          drawSelection({ cursorBlinkRate: caretBlinkRateMs() }),
          EditorView.lineWrapping,
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          syntaxHighlighting(sourceHighlightStyle, { fallback: true }),
          findDecorationsExtension,
          updateListener,
          readOnlyCompartment.of(readOnlyExtensions(readOnly || disabled)),
          placeholderCompartment.of(placeholderExt(placeholder)),
          themeCompartment.of(
            EditorView.theme(buildThemeExtension(calculatedMinHeight), {
              dark: readDocumentThemeDark(),
            }),
          ),
        ],
      }),
    });

    viewRef.current = view;
    const handle = createSourceEditorHandle(view);
    const boundEditorRef = editorRefProp.current;
    if (boundEditorRef !== undefined) {
      boundEditorRef.current = handle;
    }
    notifyReady(handle);

    return () => {
      const latestEditorRef = editorRefProp.current;
      if (latestEditorRef !== undefined && latestEditorRef.current === handle) {
        latestEditorRef.current = null;
      }
      viewRef.current = null;
      view.destroy();
    };
    // Mount once; prop-driven updates go through compartments / doc sync below.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount-only
  }, []);

  // Controlled `value` → doc. Apply only the changed range so the caret and
  // scroll position survive external syncs (note insertion, window remounts).
  useEffect(() => {
    const view = viewRef.current;
    if (view === null) return;
    if (value === lastEmittedRef.current && value === view.state.doc.toString()) return;
    const change = minimalTextChange(view.state.doc.toString(), value);
    if (change === null) {
      lastEmittedRef.current = value;
      return;
    }
    lastEmittedRef.current = value;
    view.dispatch({
      changes: change,
      annotations: [externalSyncAnnotation.of(true), Transaction.addToHistory.of(false)],
    });
  }, [value]);

  // readOnly / disabled — skip the mount-time echo (already configured above).
  useEffect(() => {
    if (skipInitialReadOnlyRef.current) {
      skipInitialReadOnlyRef.current = false;
      return;
    }
    const view = viewRef.current;
    if (view === null) return;
    view.dispatch({
      effects: readOnlyCompartment.reconfigure(readOnlyExtensions(readOnly || disabled)),
    });
  }, [readOnly, disabled, readOnlyCompartment]);

  // placeholder
  useEffect(() => {
    if (skipInitialPlaceholderRef.current) {
      skipInitialPlaceholderRef.current = false;
      return;
    }
    const view = viewRef.current;
    if (view === null) return;
    view.dispatch({
      effects: placeholderCompartment.reconfigure(placeholderExt(placeholder)),
    });
  }, [placeholder, placeholderCompartment]);

  // theme / minHeight / document data-theme
  useEffect(() => {
    if (skipInitialThemeRef.current) {
      skipInitialThemeRef.current = false;
      return;
    }
    const view = viewRef.current;
    if (view === null) return;
    view.dispatch({
      effects: themeCompartment.reconfigure(
        EditorView.theme(buildThemeExtension(calculatedMinHeight), { dark: isDark }),
      ),
    });
  }, [calculatedMinHeight, isDark, themeCompartment]);

  const wrapperStyle: CSSProperties = {
    ...style,
    // Pane passes resolved body font via `style.fontFamily`; theme reads the CSS var.
    ...(typeof style?.fontFamily === 'string'
      ? ({ '--document-body-font': style.fontFamily } as CSSProperties)
      : {}),
  };

  return (
    <div
      data-testid="source-editor"
      className={clsx('relative', wrapperClassName, {
        'opacity-50 cursor-not-allowed': disabled,
      })}
      style={wrapperStyle}
    >
      <div ref={hostRef} className={className} />
    </div>
  );
}
