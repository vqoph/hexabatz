import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { NoteCitationStyle } from '@/lib/notes';
import {
  DOCUMENT_PAGE_FLOW_REQUEST_EVENT,
  registerBeforePageFlowNotify,
} from '../pageFlow/pageFlowContext';
import { withPreservedCanvasScroll } from '../../reader/viewportAnchor';
import type { PageFlowRequestKind } from '../pageFlow/pageFlowTypingPolicy';
import { decorationsSignature, type ChapterEndNotesStorage } from './chapterEndNotesPlacement';
import { applyEndNoteChrome } from './chapterEndNotesChrome';
import { buildDecorations } from './chapterEndNotesWidget';

/** Debounced rebuild after doc edits (long-doc perf). */
const ENDNOTES_DOC_CHANGE_DEBOUNCE_MS = 200;

type ChapterEndNotesPluginState = {
  decorations: DecorationSet;
  signature: string;
};

type SetChapterEndNotesMeta = {
  decorations: DecorationSet;
  signature: string;
};

export const chapterEndNotesPluginKey = new PluginKey<ChapterEndNotesPluginState>(
  'chapterEndNotes',
);

const EMPTY_STATE: ChapterEndNotesPluginState = {
  decorations: DecorationSet.empty,
  signature: '',
};

const DEFAULT_STORAGE: ChapterEndNotesStorage = {
  notes: [],
  onEditNote: () => undefined,
  editLabel: 'Edit note',
  notesLabel: 'Notes',
  formatPagesRange: (from, to) => (from === to ? `Notes · ${from}` : `Notes · ${from}–${to}`),
  viewMode: 'scroll',
  citationStyle: 'brackets',
  showEditAffordance: true,
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    chapterEndNotes: {
      setChapterEndNotes: (
        payload: Partial<
          Pick<
            ChapterEndNotesStorage,
            | 'notes'
            | 'onEditNote'
            | 'editLabel'
            | 'notesLabel'
            | 'formatPagesRange'
            | 'showEditAffordance'
          >
        >,
      ) => ReturnType;
    };
  }

  interface Storage {
    chapterEndNotes: ChapterEndNotesStorage;
  }
}

function readViewMode(view: EditorView): string {
  const canvas = view.dom.closest('.document-page-canvas');
  return canvas?.getAttribute('data-view-mode') ?? 'scroll';
}

function readCitationStyle(view: EditorView): NoteCitationStyle {
  const shell = view.dom.closest('.document-tiptap-shell');
  return shell?.getAttribute('data-note-citation-style') === 'parentheses'
    ? 'parentheses'
    : 'brackets';
}

/**
 * PageFlow merges endnote height via DOM peel so destination page breaks and
 * intra-notes spacers match painted layout.
 */
function requestPageFlow(view: EditorView, kind: PageFlowRequestKind = 'idle'): void {
  const canvas = view.dom.closest('.document-page-canvas');
  if (!(canvas instanceof HTMLElement)) return;
  canvas.dispatchEvent(
    new CustomEvent(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, {
      bubbles: true,
      detail: { kind },
    }),
  );
}

// Re-exports — public surface stays stable for existing importers.
export type {
  ChapterEndNotesStorage,
  ChapterMarkerSpan,
  EndNoteItem,
  ChapterContentRange,
} from './chapterEndNotesPlacement';
export {
  rangesForChapterMarkers,
  notesForRange,
  widgetPosForRange,
  collectChapterEndNotePlacements,
  chapterEndNotesWidgetKey,
  chapterEndNotesGroupingSignature,
} from './chapterEndNotesPlacement';
export {
  DOCUMENT_ENDNOTES_FOLD_EVENT,
  setAllChapterEndnotesCollapsed,
  areAllChapterEndnotesCollapsed,
  hasChapterEndnotes,
} from '@/lib/document-layout/chapter-endnotes-fold';

/**
 * Cited notes rendered (read-only) at the end of each chapter in both view
 * modes. Not part of the markdown document — decoration widgets only.
 */
export const ChapterEndNotes = Extension.create({
  name: 'chapterEndNotes',

  addStorage() {
    return { ...DEFAULT_STORAGE };
  },

  addCommands() {
    return {
      setChapterEndNotes:
        (payload) =>
        ({ editor, dispatch }) => {
          Object.assign(editor.storage.chapterEndNotes, payload);
          if (!dispatch) return true;
          const storage = editor.storage.chapterEndNotes as ChapterEndNotesStorage;
          const signature = decorationsSignature(storage, editor.state.doc);
          const current = chapterEndNotesPluginKey.getState(editor.state);
          if (current?.signature === signature) return true;
          const next: SetChapterEndNotesMeta = {
            decorations: buildDecorations(editor.state.doc, storage),
            signature,
          };
          const tr = editor.state.tr.setMeta(chapterEndNotesPluginKey, next);
          tr.setMeta('addToHistory', false);
          // Capture the view now: reading `editor.view` after the frame throws when
          // the editor was unmounted/destroyed in between (remount, HMR, navigation).
          // A destroyed view has a detached `dom`, so `requestPageFlow` no-ops.
          const view = editor.view;
          withPreservedCanvasScroll(view, () => {
            dispatch(tr);
          });
          requestAnimationFrame(() => requestPageFlow(view, 'geometry'));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const getStorage = (): ChapterEndNotesStorage => this.storage as ChapterEndNotesStorage;

    return [
      new Plugin<ChapterEndNotesPluginState>({
        key: chapterEndNotesPluginKey,
        state: {
          init(): ChapterEndNotesPluginState {
            return EMPTY_STATE;
          },
          apply(
            tr: Transaction,
            value: ChapterEndNotesPluginState,
            _old: EditorState,
            next: EditorState,
          ): ChapterEndNotesPluginState {
            const meta = tr.getMeta(chapterEndNotesPluginKey) as SetChapterEndNotesMeta | undefined;
            if (meta?.decorations) return meta;
            if (!tr.docChanged) return value;
            // Full-doc replaces (remote setContent) drop mapped widgets while the
            // note-grouping signature often stays identical — clear signature so
            // the debounced commit rebuilds decorations.
            const mapped = value.decorations.map(tr.mapping, next.doc);
            const beforeCount = value.decorations.find().length;
            const afterCount = mapped.find().length;
            if (afterCount < beforeCount) {
              return { decorations: mapped, signature: '' };
            }
            return {
              ...value,
              decorations: mapped,
            };
          },
        },
        props: {
          decorations(state) {
            return chapterEndNotesPluginKey.getState(state)?.decorations ?? DecorationSet.empty;
          },
        },
        view(editorView) {
          let destroyed = false;
          let attrObserver: MutationObserver | null = null;
          let observedCanvas: HTMLElement | null = null;
          let observedShell: HTMLElement | null = null;
          let docDebounce: ReturnType<typeof setTimeout> | null = null;

          const syncFromDom = (): void => {
            const storage = getStorage();
            storage.viewMode = readViewMode(editorView);
            storage.citationStyle = readCitationStyle(editorView);
          };

          const commit = (requestFlow = true): void => {
            if (destroyed || editorView.isDestroyed) return;
            syncFromDom();
            const storage = getStorage();
            const signature = decorationsSignature(storage, editorView.state.doc);
            const current = chapterEndNotesPluginKey.getState(editorView.state);
            if (current?.signature === signature) return;

            const next: SetChapterEndNotesMeta = {
              decorations: buildDecorations(editorView.state.doc, storage),
              signature,
            };
            const tr = editorView.state.tr.setMeta(chapterEndNotesPluginKey, next);
            tr.setMeta('addToHistory', false);
            withPreservedCanvasScroll(editorView, () => {
              editorView.dispatch(tr);
            });
            if (requestFlow && !editorView.hasFocus()) {
              requestAnimationFrame(() => {
                if (destroyed || editorView.isDestroyed) return;
                requestPageFlow(editorView);
              });
            }
          };

          const bindObservers = (): void => {
            if (destroyed || editorView.isDestroyed) return;
            attrObserver?.disconnect();
            attrObserver = null;

            const canvas = editorView.dom.closest('.document-page-canvas');
            const shell = editorView.dom.closest('.document-tiptap-shell');
            observedCanvas = canvas instanceof HTMLElement ? canvas : null;
            observedShell = shell instanceof HTMLElement ? shell : null;

            if (typeof MutationObserver === 'undefined') return;
            attrObserver = new MutationObserver(() => {
              commit();
            });
            if (observedCanvas) {
              attrObserver.observe(observedCanvas, {
                attributes: true,
                attributeFilter: ['data-view-mode'],
              });
            }
            if (observedShell) {
              attrObserver.observe(observedShell, {
                attributes: true,
                attributeFilter: ['data-view-mode', 'data-note-citation-style'],
              });
            }
          };

          const onFlowRequest = (event: Event): void => {
            if (destroyed || editorView.isDestroyed) return;
            const canvas = editorView.dom.closest('.document-page-canvas');
            if (!(canvas instanceof HTMLElement) || event.target !== canvas) {
              return;
            }
            bindObservers();
            commit(false);
          };

          const scheduleCommit = (): void => {
            if (docDebounce) clearTimeout(docDebounce);
            docDebounce = setTimeout(() => {
              docDebounce = null;
              commit();
            }, ENDNOTES_DOC_CHANGE_DEBOUNCE_MS);
          };

          const unregisterBeforeNotify = registerBeforePageFlowNotify((view) => {
            if (destroyed || editorView.isDestroyed || view !== editorView) return;
            syncFromDom();
            applyEndNoteChrome(editorView, getStorage());
          });

          bindObservers();
          requestAnimationFrame(() => {
            if (destroyed || editorView.isDestroyed) return;
            bindObservers();
            commit();
          });
          document.addEventListener(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, onFlowRequest);

          return {
            update(updatedView, prevState) {
              const canvas = updatedView.dom.closest('.document-page-canvas');
              if (canvas instanceof HTMLElement && canvas !== observedCanvas) {
                bindObservers();
                commit();
              }
              if (updatedView.state.doc !== prevState.doc) {
                scheduleCommit();
              }
            },
            destroy() {
              destroyed = true;
              if (docDebounce) clearTimeout(docDebounce);
              unregisterBeforeNotify();
              document.removeEventListener(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, onFlowRequest);
              attrObserver?.disconnect();
              attrObserver = null;
              observedCanvas = null;
              observedShell = null;
            },
          };
        },
      }),
    ];
  },
});
