import { Extension } from '@tiptap/core';
import { resolveDocumentTypographyId } from 'ts-shared';
import { pageFlowDestinationGeometryKey } from './pageFlowTypingPolicy';
import {
  DOCUMENT_PAGE_FLOW_REQUEST_EVENT,
  DEFAULT_STORAGE,
  sanitizePageLayout,
  type PageFlowDestination,
  type PageFlowStorage,
} from './pageFlowContext';
import { createPageFlowPlugins } from './pageFlowPlugin';

export {
  DOCUMENT_PAGE_GAP_PX,
  DOCUMENT_PAGE_GAP,
  DOCUMENT_PAGE_FLOW_EVENT,
  DOCUMENT_PAGE_FLOW_REQUEST_EVENT,
  pageFlowPluginKey,
} from './pageFlowContext';
export type { PageFlowDestination } from './pageFlowContext';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pageFlow: {
      setPageFlowDestination: (next: Partial<PageFlowDestination>) => ReturnType;
    };
  }

  interface Storage {
    pageFlow: PageFlowStorage;
  }
}

/**
 * Page breaks come from hexabatz-core destination measure (markdown +
 * pageLayout + typography), not from the live editor column width.
 *
 * Chapter endnotes (TipTap decoration widgets) are folded in via DOM peel
 * ({@link measureDomEndnotesForPagination}) when present. Edit-window mode
 * may still under-count off-screen chapter endnotes for total pageCount.
 */
export const PageFlow = Extension.create({
  name: 'pageFlow',

  addStorage() {
    return { ...DEFAULT_STORAGE } satisfies PageFlowStorage;
  },

  addCommands() {
    return {
      setPageFlowDestination:
        (next) =>
        ({ editor, dispatch }) => {
          const storage = editor.storage.pageFlow as PageFlowStorage;
          const before = pageFlowDestinationGeometryKey(storage);
          if (next.pageLayout !== undefined) {
            storage.pageLayout = sanitizePageLayout(next.pageLayout);
          }
          if (next.typographyId !== undefined) {
            storage.typographyId = resolveDocumentTypographyId(next.typographyId);
          }
          if (next.locale !== undefined) {
            storage.locale = next.locale;
          }
          if (next.apiPageCount !== undefined) {
            storage.apiPageCount =
              typeof next.apiPageCount === 'number' && next.apiPageCount > 0
                ? next.apiPageCount
                : null;
          }
          if (next.assembledMarkdownProvider !== undefined) {
            storage.assembledMarkdownProvider = next.assembledMarkdownProvider ?? null;
          }
          if (!dispatch) return true;
          const after = pageFlowDestinationGeometryKey(storage);
          if (before === after) return true;
          document.dispatchEvent(
            new CustomEvent(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, {
              bubbles: true,
              detail: { kind: 'geometry' },
            }),
          );
          // Also schedule via canvas when the editor is mounted under one.
          const canvas = editor.view?.dom?.closest('.document-page-canvas');
          if (canvas instanceof HTMLElement) {
            canvas.dispatchEvent(
              new CustomEvent(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, {
                bubbles: true,
                detail: { kind: 'geometry' },
              }),
            );
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return createPageFlowPlugins({
      getEditor: () => this.editor,
    });
  },
});
