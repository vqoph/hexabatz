import { EditorSelection } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

/**
 * Vertical scroll strategy for {@link SourceEditorHandle.scrollToIndex}.
 * Mirrors CodeMirror's `EditorView.scrollIntoView` `y` option and
 * `Element.scrollIntoView({ block })`.
 */
export type SourceScrollBlock = 'nearest' | 'start' | 'end' | 'center';

/**
 * Plain-text surface over a CodeMirror 6 {@link EditorView}: `.value`,
 * `.selectionStart` / `.selectionEnd`, `.setSelectionRange`, `.focus()`, and
 * `.scrollToIndex`. Shared via `sourceEditorRef` / `editorRef`.
 */
export type SourceEditorHandle = {
  get value(): string;

  get selectionStart(): number;

  get selectionEnd(): number;

  setSelectionRange(start: number, end: number): void;
  focus(): void;
  scrollToIndex(index: number, options?: { block?: SourceScrollBlock }): void;

  /** Underlying CM6 view for extensions / advanced callers. */
  readonly view: EditorView;
};

function clampPos(view: EditorView, pos: number): number {
  const len = view.state.doc.length;
  if (pos < 0) return 0;
  if (pos > len) return len;
  return pos;
}

/**
 * Build a {@link SourceEditorHandle} bound to a live {@link EditorView}.
 * The handle reads/writes the view at call time (not a snapshot).
 */
export function createSourceEditorHandle(view: EditorView): SourceEditorHandle {
  const handle: SourceEditorHandle = {
    get value() {
      return view.state.doc.toString();
    },

    get selectionStart() {
      return view.state.selection.main.from;
    },

    get selectionEnd() {
      return view.state.selection.main.to;
    },

    setSelectionRange(start: number, end: number) {
      const from = clampPos(view, Math.min(start, end));
      const to = clampPos(view, Math.max(start, end));
      view.dispatch({
        selection: EditorSelection.single(from, to),
      });
    },

    focus() {
      view.focus();
    },

    scrollToIndex(index: number, options?: { block?: SourceScrollBlock }) {
      const pos = clampPos(view, index);
      const block = options?.block ?? 'nearest';
      view.dispatch({
        effects: EditorView.scrollIntoView(pos, { y: block }),
      });
    },

    get view() {
      return view;
    },
  };

  return handle;
}
