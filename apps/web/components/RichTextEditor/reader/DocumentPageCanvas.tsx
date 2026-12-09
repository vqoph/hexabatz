import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { type DocumentPageLayout } from 'ts-shared';
import {
  pageLayoutCssProperties,
  resolvePagePreviewScaleForPagesLayout,
} from '@/lib/document-layout/document-page-geometry';
import type { DocumentCanvasAlign } from '@/lib/document-display/document-canvas-align';
import type { DocumentPagesLayout } from '@/lib/document-display/document-pages-layout';
import type { DocumentScrollWidth } from '@/lib/document-display/document-scroll-width';
import type { DocumentViewMode } from '@/lib/document-display/document-view-mode';
import {
  initialFacingVisibleIndices,
  syncFacingPageMirrors,
} from '@/lib/document-layout/facing-page-mirrors';
import { computePageSpreadLayout } from '@/lib/document-layout/page-spread-layout';
import type { EditWindowLoader as EditWindowLoaderKind } from '../editWindow/types';
import { EditWindowLoader } from '../chrome/EditWindowLoader';
import {
  DOCUMENT_PAGE_GAP_PX,
  DOCUMENT_PAGE_FLOW_EVENT,
  DOCUMENT_PAGE_FLOW_REQUEST_EVENT,
  PAGE_MEASURE_PROSE_CLASS,
} from '../extensions';
import { DOCUMENT_ENDNOTES_FOLD_EVENT } from '@/lib/document-layout/chapter-endnotes-fold';

type DocumentPageCanvasProps = {
  pageLayout: DocumentPageLayout;
  viewMode: DocumentViewMode;
  pagesLayout?: DocumentPagesLayout;
  canvasAlign: DocumentCanvasAlign;
  /** Scroll column width; ignored in pages mode. */
  scrollWidth?: DocumentScrollWidth;
  pagePreset: string;
  bodyFontFamily?: string;
  children: ReactNode;
  shellStyle?: CSSProperties;
  shellDataAttributes?: Record<string, string>;
  editWindowLoader?: EditWindowLoaderKind;
  editWindowLoaderEpoch?: number;
};

function pageLayoutKey(layout: DocumentPageLayout): string {
  return [
    layout.preset,
    layout.widthMm ?? '',
    layout.heightMm ?? '',
    layout.marginTopMm ?? '',
    layout.marginBottomMm ?? '',
    layout.marginLeftMm ?? '',
    layout.marginRightMm ?? '',
    layout.bodySizePt ?? '',
  ].join(':');
}

function requestPageFlow(canvas: HTMLElement): void {
  canvas.dispatchEvent(
    new CustomEvent(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, {
      bubbles: true,
      detail: { kind: 'geometry' },
    }),
  );
}

export const DocumentPageCanvas = forwardRef<HTMLDivElement, DocumentPageCanvasProps>(
  function DocumentPageCanvas(
    {
      pageLayout,
      viewMode,
      pagesLayout = 'single',
      canvasAlign,
      scrollWidth = 'comfort',
      pagePreset,
      bodyFontFamily,
      children,
      shellStyle,
      shellDataAttributes,
      editWindowLoader = null,
      editWindowLoaderEpoch = 0,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLDivElement>(null);
    const visibleFacingRef = useRef<Set<number>>(new Set());
    const [pageCount, setPageCount] = useState(1);
    const layoutKey = pageLayoutKey(pageLayout);
    const effectivePagesLayout: DocumentPagesLayout = viewMode === 'pages' ? pagesLayout : 'single';
    const effectiveScrollWidth: DocumentScrollWidth =
      viewMode === 'scroll' ? scrollWidth : 'comfort';
    const facingPreview = viewMode === 'pages' && effectivePagesLayout === 'facing';

    const previewScale = useMemo(
      () => resolvePagePreviewScaleForPagesLayout(pageLayout, effectivePagesLayout),
      [pageLayout, effectivePagesLayout],
    );

    const canvasVars = useMemo(() => {
      const gapPx = Math.round(DOCUMENT_PAGE_GAP_PX * previewScale * 100) / 100;
      const vars: Record<string, string> = {
        ...(pageLayoutCssProperties(pageLayout, previewScale) as Record<string, string>),
        '--page-gap': `${gapPx}px`,
      };
      if (bodyFontFamily) vars['--document-body-font'] = bodyFontFamily;
      return vars as CSSProperties;
    }, [pageLayout, previewScale, bodyFontFamily]);

    const pageWidthPx = useMemo(() => {
      const raw = (canvasVars as Record<string, string>)['--page-width'];
      const value = Number.parseFloat(raw ?? '');
      return Number.isFinite(value) ? value : 0;
    }, [canvasVars]);

    const pageHeightPx = useMemo(() => {
      const raw = (canvasVars as Record<string, string>)['--page-height'];
      const value = Number.parseFloat(raw ?? '');
      return Number.isFinite(value) ? value : 0;
    }, [canvasVars]);

    const gapPx = useMemo(() => {
      const raw = (canvasVars as Record<string, string>)['--page-gap'];
      const value = Number.parseFloat(raw ?? '');
      return Number.isFinite(value) ? value : DOCUMENT_PAGE_GAP_PX;
    }, [canvasVars]);

    const pagePitchPx = pageHeightPx + gapPx;

    const spreadLayout = useMemo(
      () =>
        computePageSpreadLayout({
          pageCount,
          pageWidth: pageWidthPx,
          pageHeight: pageHeightPx,
          gap: gapPx,
          layout: effectivePagesLayout,
        }),
      [pageCount, pageWidthPx, pageHeightPx, gapPx, effectivePagesLayout],
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const onPageFlow = (event: Event) => {
        const detail = (event as CustomEvent<{ pageCount?: number }>).detail;
        const next =
          typeof detail?.pageCount === 'number' && detail.pageCount > 0 ? detail.pageCount : 1;
        setPageCount((prev) => (prev === next ? prev : next));
      };

      canvas.addEventListener(DOCUMENT_PAGE_FLOW_EVENT, onPageFlow);
      const initial = Number.parseInt(canvas.getAttribute('data-page-count') ?? '1', 10);
      if (Number.isFinite(initial) && initial > 0) setPageCount(initial);

      return () => canvas.removeEventListener(DOCUMENT_PAGE_FLOW_EVENT, onPageFlow);
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (viewMode === 'pages') {
        const fromDom = Number.parseInt(canvas.getAttribute('data-page-count') ?? '1', 10);
        if (Number.isFinite(fromDom) && fromDom > 0) {
          setPageCount((prev) => (prev === fromDom ? prev : fromDom));
        }
      }

      requestPageFlow(canvas);
      const raf = requestAnimationFrame(() => {
        requestPageFlow(canvas);
      });
      return () => cancelAnimationFrame(raf);
    }, [viewMode, layoutKey, effectivePagesLayout, effectiveScrollWidth]);

    // Facing content: virtualized translateY mirrors (≤ FACING_MIRROR_MAX clones).
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || !facingPreview || !(pagePitchPx > 0)) {
        visibleFacingRef.current = new Set();
        return;
      }

      visibleFacingRef.current = initialFacingVisibleIndices(pageCount);

      let raf = 0;
      const runSync = (forceRefresh: boolean) => {
        syncFacingPageMirrors({
          canvas,
          pageCount,
          pagePitchPx,
          visibleIndices: visibleFacingRef.current,
          forceRefresh,
        });
      };
      const scheduleSync = (forceRefresh: boolean) => {
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          raf = 0;
          runSync(forceRefresh);
        });
      };

      runSync(true);

      const onPageFlow = () => scheduleSync(true);
      canvas.addEventListener(DOCUMENT_PAGE_FLOW_EVENT, onPageFlow);
      // Expand/collapse mutates the hidden source — refresh visible clones.
      const onEndnotesFold = () => scheduleSync(true);
      canvas.addEventListener(DOCUMENT_ENDNOTES_FOLD_EVENT, onEndnotesFold);

      const overscan = Math.max(48, Math.round(pagePitchPx * 1.25));
      const observer = new IntersectionObserver(
        (entries) => {
          let changed = false;
          for (const entry of entries) {
            const raw = (entry.target as HTMLElement).dataset.pageIndex;
            const index = raw !== undefined ? Number.parseInt(raw, 10) : NaN;
            if (!Number.isFinite(index)) continue;
            if (entry.isIntersecting) {
              if (!visibleFacingRef.current.has(index)) {
                visibleFacingRef.current.add(index);
                changed = true;
              }
            } else if (visibleFacingRef.current.delete(index)) {
              changed = true;
            }
          }
          if (!changed) return;
          // Membership-only update: clone newly visible, drop left — no full refresh.
          scheduleSync(false);
        },
        {
          root: canvas,
          rootMargin: `${overscan}px 0px`,
          threshold: 0,
        },
      );

      const sheets = canvas.querySelectorAll(
        ':scope > .document-page-canvas__stack .document-page-sheet',
      );
      sheets.forEach((sheet, index) => {
        if (!(sheet instanceof HTMLElement) || index >= pageCount) return;
        sheet.dataset.pageIndex = String(index);
        observer.observe(sheet);
      });

      return () => {
        if (raf) cancelAnimationFrame(raf);
        canvas.removeEventListener(DOCUMENT_PAGE_FLOW_EVENT, onPageFlow);
        canvas.removeEventListener(DOCUMENT_ENDNOTES_FOLD_EVENT, onEndnotesFold);
        observer.disconnect();
        // Drop mirrors when leaving facing so we never leave clones around.
        const clips = canvas.querySelectorAll('.document-page-sheet__clip');
        clips.forEach((clip) => {
          if (clip.childNodes.length) clip.replaceChildren();
        });
        visibleFacingRef.current = new Set();
      };
    }, [facingPreview, pageCount, pagePitchPx, layoutKey]);

    const setRefs = (node: HTMLDivElement | null) => {
      canvasRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    };

    const stackStyle: CSSProperties | undefined = facingPreview
      ? {
          width: `${spreadLayout.width}px`,
          height: `${spreadLayout.height}px`,
        }
      : undefined;

    return (
      <div className="document-page-canvas-host">
        <div
          ref={setRefs}
          className="document-page-canvas"
          data-view-mode={viewMode}
          data-pages-layout={effectivePagesLayout}
          data-canvas-align={canvasAlign}
          data-scroll-width={effectiveScrollWidth}
          data-page-preset={pagePreset}
          data-page-layout={layoutKey}
          style={canvasVars}
        >
          {viewMode === 'pages' && (
            <div className="document-page-canvas__stack" aria-hidden style={stackStyle}>
              {Array.from({ length: pageCount }, (_, index) => {
                const position = spreadLayout.positions[index];
                const sheetStyle: CSSProperties | undefined =
                  facingPreview && position
                    ? {
                        position: 'absolute',
                        left: `${position.left}px`,
                        top: `${position.top}px`,
                      }
                    : undefined;
                return (
                  <div
                    key={`${layoutKey}-${index}`}
                    className="document-page-sheet"
                    data-page-index={facingPreview ? index : undefined}
                    style={sheetStyle}
                  >
                    {facingPreview ? (
                      <div className="document-page-sheet__clip" data-page-index={index} />
                    ) : null}
                    <span className="document-page-sheet__folio">{index + 1}</span>
                  </div>
                );
              })}
            </div>
          )}
          <div
            className={
              viewMode === 'scroll' && effectiveScrollWidth === 'comfort'
                ? 'document-tiptap-shell document-editor-writing-column'
                : 'document-tiptap-shell'
            }
            data-view-mode={viewMode}
            data-pages-layout={effectivePagesLayout}
            data-scroll-width={effectiveScrollWidth}
            data-page-preset={pagePreset}
            data-facing-source={facingPreview ? 'true' : undefined}
            {...shellDataAttributes}
            style={shellStyle}
          >
            {(editWindowLoader === 'previous' || editWindowLoader === 'next') && (
              <EditWindowLoader kind="edge" direction={editWindowLoader} />
            )}
            {children}
          </div>
          <div className="document-page-measure" aria-hidden>
            <div
              className="document-tiptap-shell"
              data-view-mode="pages"
              data-pages-layout="single"
              data-page-preset={pagePreset}
              {...shellDataAttributes}
            >
              <div className={`ProseMirror ${PAGE_MEASURE_PROSE_CLASS}`} />
            </div>
          </div>
        </div>
        {editWindowLoader === 'navigate' && (
          <EditWindowLoader key={`navigate-${editWindowLoaderEpoch}`} kind="navigate" />
        )}
      </div>
    );
  },
);
