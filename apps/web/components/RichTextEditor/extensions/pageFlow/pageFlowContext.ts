import { PluginKey } from '@tiptap/pm/state';
import { DecorationSet, type EditorView } from '@tiptap/pm/view';
import {
  resolveDocumentTypographyId,
  requireHexabatzCoreWasm,
  type DocumentPageLayout,
  type DocumentTypographyId,
  type PaginationBreak,
  type TypographyLocale,
} from 'ts-shared';

/** Vertical gap between stacked page sheets at previewScale = 1. */
export const DOCUMENT_PAGE_GAP_PX = 24;

export const DOCUMENT_PAGE_GAP = `${DOCUMENT_PAGE_GAP_PX}px`;

/** Canvas listens for this to size the decorative page sheets. */
export const DOCUMENT_PAGE_FLOW_EVENT = 'document-page-flow';

/**
 * Canvas dispatches this on mount / view-mode change so PageFlow rebinds
 * observers after TipTap moves the editor DOM (source ↔ visual).
 */
export const DOCUMENT_PAGE_FLOW_REQUEST_EVENT = 'document-page-flow-request';

/**
 * Runs synchronously before {@link DOCUMENT_PAGE_FLOW_EVENT} so listeners
 * (facing mirrors) see endnote sheet spacers already in the source DOM.
 */
export type BeforePageFlowNotify = (view: EditorView) => void;

const beforePageFlowNotifyHandlers = new Set<BeforePageFlowNotify>();

export function registerBeforePageFlowNotify(handler: BeforePageFlowNotify): () => void {
  beforePageFlowNotifyHandlers.add(handler);
  return () => {
    beforePageFlowNotifyHandlers.delete(handler);
  };
}

export function runBeforePageFlowNotify(view: EditorView): void {
  for (const handler of beforePageFlowNotifyHandlers) {
    handler(view);
  }
}

export type PageFlowPluginState = {
  decorations: DecorationSet;
  pageCount: number;
  breaks: PaginationBreak[];
  /** Pages ending before the mounted edit-window slice (scroll folios). */
  folioBase: number;
  /** Geometry only (format / scale / pitch). View mode is stored separately. */
  layoutEpoch: string;
  viewMode: string;
};

export const pageFlowPluginKey = new PluginKey<PageFlowPluginState>('pageFlow');

export type PageFlowDestination = {
  pageLayout: DocumentPageLayout;
  typographyId: DocumentTypographyId | string;
  locale: TypographyLocale;
  /** Persisted API pageCount when available (reference only; overlays use live measure). */
  apiPageCount?: number | null;
  /** Full assembled markdown for destination measure (edit-window mode). */
  assembledMarkdownProvider?: (() => string) | null;
};

export type PageFlowStorage = PageFlowDestination;

export type PageFlowContext = {
  canvas: HTMLElement;
  viewMode: string;
  /**
   * `single` | `facing` — sheet chrome when viewMode is pages.
   * Page-flow spacers always use the single-column pitch; facing content is a
   * display-only virtualized clip/transform preview of that column.
   */
  pagesLayout: 'single' | 'facing';
  /**
   * Distance from the bottom of a page content box to the top of the next one
   * in a vertical stack: pageHeight + gap - contentHeight (= margins + gap when
   * CSS vars are consistent).
   */
  pageTransitionPx: number;
  contentHeightPx: number;
  pageWidthPx: number;
  gapPx: number;
  layoutEpoch: string;
  pageLayout: DocumentPageLayout;
  typographyId: DocumentTypographyId;
  locale: TypographyLocale;
  apiPageCount: number | null;
};

export const EMPTY_STATE: PageFlowPluginState = {
  decorations: DecorationSet.empty,
  pageCount: 1,
  breaks: [],
  folioBase: 0,
  layoutEpoch: '',
  viewMode: '',
};

export const DEFAULT_STORAGE: PageFlowStorage = {
  pageLayout: { preset: 'pocket' },
  typographyId: 'literata',
  locale: 'en',
  apiPageCount: null,
  assembledMarkdownProvider: null,
};

export function readCssPx(styles: CSSStyleDeclaration, name: string): number {
  const value = Number.parseFloat(styles.getPropertyValue(name));
  return Number.isFinite(value) ? value : 0;
}

export function sanitizePageLayout(raw: unknown): DocumentPageLayout {
  return requireHexabatzCoreWasm().resolveDocumentPageLayout(raw);
}

export function readDestinationFromDom(canvas: HTMLElement): {
  pageLayout: DocumentPageLayout;
  typographyId: DocumentTypographyId;
  locale: TypographyLocale;
} {
  const preset = canvas.getAttribute('data-page-preset') ?? 'pocket';
  const shell = canvas.querySelector('.document-tiptap-shell');
  const typographyRaw =
    (shell instanceof HTMLElement ? shell.getAttribute('data-typography') : null) ??
    canvas.getAttribute('data-typography');
  const language =
    (shell instanceof HTMLElement
      ? (shell.getAttribute('data-language') ?? shell.getAttribute('lang'))
      : null) ?? canvas.getAttribute('lang');
  return {
    pageLayout: sanitizePageLayout({ preset }),
    typographyId: resolveDocumentTypographyId(typographyRaw),
    locale: requireHexabatzCoreWasm().resolveTypographyLocaleId(language),
  };
}

export function readContext(view: EditorView, storage: PageFlowStorage): PageFlowContext | null {
  const canvas = view.dom.closest('.document-page-canvas');
  if (!(canvas instanceof HTMLElement)) return null;

  // Vars live on the canvas; spacers must match decorative sheet pitch even
  // though break *positions* come from shared destination measure.
  const styles = getComputedStyle(canvas);
  const contentHeightPx = readCssPx(styles, '--page-content-height');
  const pageHeightPx = readCssPx(styles, '--page-height');
  const pageWidthPx = readCssPx(styles, '--page-width');
  if (contentHeightPx <= 0 || pageHeightPx <= 0) return null;

  const gapPx = readCssPx(styles, '--page-gap') || DOCUMENT_PAGE_GAP_PX;
  const viewMode = canvas.getAttribute('data-view-mode') ?? 'scroll';
  const pagesLayoutAttr = canvas.getAttribute('data-pages-layout');
  const pagesLayout = pagesLayoutAttr === 'facing' ? 'facing' : 'single';
  const pageTransitionPx = Math.max(0, pageHeightPx + gapPx - contentHeightPx);

  const fromDom = readDestinationFromDom(canvas);
  const pageLayout = sanitizePageLayout(storage.pageLayout ?? fromDom.pageLayout);
  const typographyId = resolveDocumentTypographyId(storage.typographyId ?? fromDom.typographyId);
  const locale = storage.locale ?? fromDom.locale;
  const apiPageCount =
    typeof storage.apiPageCount === 'number' && storage.apiPageCount > 0
      ? storage.apiPageCount
      : null;

  return {
    canvas,
    viewMode,
    pagesLayout,
    pageTransitionPx,
    contentHeightPx,
    pageWidthPx,
    gapPx,
    pageLayout,
    typographyId,
    locale,
    apiPageCount,
    layoutEpoch: [
      canvas.getAttribute('data-page-layout') ?? '',
      typographyId,
      contentHeightPx.toFixed(2),
      pageHeightPx.toFixed(2),
      pageWidthPx.toFixed(2),
      gapPx.toFixed(2),
      pageTransitionPx.toFixed(2),
      pagesLayout,
    ].join('|'),
  };
}
