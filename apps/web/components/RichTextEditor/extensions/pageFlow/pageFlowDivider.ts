import { PAGE_FLOW_ATTR } from './pageFlowMeasure';

export const PAGE_DIVIDER_CLASS = 'document-page-divider';
export const PAGE_DIVIDER_INLINE_CLASS = 'document-page-divider--inline';
export const PAGE_DIVIDER_ELBOW_CLASS = 'document-page-divider--elbow';

/**
 * Room for the folio pill plus a short elbow. Tighter leftovers wrap onto the
 * next line as a full-width rule (no coude) instead of overlapping the text.
 */
export const INLINE_DIVIDER_MIN_PX = 64;

export type InlineDividerLayout = {
  widthPx: number;
  elbow: boolean;
};

/**
 * How an inline (mid-paragraph) scroll divider should occupy the cut line.
 * Plenty of leftover → fill it and draw a right-edge elbow. Too tight → full
 * column width so the widget wraps onto its own line.
 */
export function remainingLineWidthPx(
  contentLeft: number,
  contentRight: number,
  breakLeft: number,
  minWidthPx = INLINE_DIVIDER_MIN_PX,
): InlineDividerLayout {
  const contentWidth = Math.max(0, contentRight - contentLeft);
  const remaining = contentRight - breakLeft;
  if (remaining >= minWidthPx) {
    return {
      widthPx: Math.min(contentWidth, Math.max(0, remaining)),
      elbow: true,
    };
  }
  return { widthPx: contentWidth, elbow: false };
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const EDGE_EPS_PX = 8;
const LABEL_INSET_PX = 16;
/** Extra air between the dashed rule and glyphs (scroll overlay only). */
const RULE_AIR_PX = 4;

type DividerPin = 'line-top' | 'line-bottom' | 'line-mid';

type DividerPath = {
  elbow: boolean;
  widthPx: number;
  heightPx: number;
  d: string;
  pin: DividerPin;
};

function dividerPath(input: {
  pageWidthPx: number;
  breakXPx: number;
  lineHeightPx: number;
  inline: boolean;
  contentInsetLeftPx: number;
  contentInsetRightPx: number;
}): DividerPath {
  const width = Math.max(0, input.pageWidthPx);
  const breakX = Math.min(width, Math.max(0, input.breakXPx));
  const contentLeft = input.contentInsetLeftPx;
  const contentRight = width - input.contentInsetRightPx;
  const roomLeft = breakX - contentLeft;
  const roomRight = contentRight - breakX;
  const elbow =
    input.inline && input.lineHeightPx > 4 && roomLeft > EDGE_EPS_PX && roomRight > EDGE_EPS_PX;

  if (!elbow) {
    const pin: DividerPin = !input.inline
      ? 'line-mid'
      : roomLeft <= EDGE_EPS_PX
        ? 'line-top'
        : roomRight <= EDGE_EPS_PX
          ? 'line-bottom'
          : 'line-mid';
    return {
      elbow: false,
      widthPx: width,
      heightPx: 1,
      d: `M 0 0.5 H ${width.toFixed(2)}`,
      pin,
    };
  }

  const height = input.lineHeightPx + 2 * RULE_AIR_PX;
  return {
    elbow: true,
    widthPx: width,
    heightPx: height,
    d: `M 0 ${(height - 0.5).toFixed(2)} H ${breakX.toFixed(2)} V 0.5 H ${width.toFixed(2)}`,
    pin: 'line-top',
  };
}

/** Scroll-mode page boundary: overlay hairline + folio of the page that ended. */
export function createScrollPageDivider(pageNumber: number, inline: boolean): HTMLElement {
  const el = document.createElement(inline ? 'span' : 'div');
  el.className = inline ? `${PAGE_DIVIDER_CLASS} ${PAGE_DIVIDER_INLINE_CLASS}` : PAGE_DIVIDER_CLASS;
  el.setAttribute(PAGE_FLOW_ATTR, '');
  el.setAttribute('aria-hidden', 'true');
  el.contentEditable = 'false';

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('document-page-divider__rule');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1');
  path.setAttribute('stroke-dasharray', '2 3');
  path.setAttribute('stroke-linejoin', 'miter');
  path.setAttribute('stroke-linecap', 'square');
  svg.append(path);

  const label = document.createElement('span');
  label.className = 'document-page-divider__label';
  label.textContent = String(pageNumber);

  el.append(svg, label);

  requestAnimationFrame(() => {
    if (el.isConnected) layoutDivider(el);
  });

  return el;
}

function parsePx(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function pageBox(el: HTMLElement): DOMRect | null {
  const shell = el.closest('.document-tiptap-shell');
  if (shell instanceof HTMLElement) return shell.getBoundingClientRect();
  const prose = el.closest('.ProseMirror');
  if (prose instanceof HTMLElement) return prose.getBoundingClientRect();
  return null;
}

function caretRectBefore(el: HTMLElement): DOMRect | null {
  const previous = el.previousSibling;
  if (previous) {
    const range = document.createRange();
    if (previous.nodeType === Node.TEXT_NODE) {
      const text = previous as Text;
      range.setStart(text, text.length);
      range.collapse(true);
    } else if (previous.nodeType === Node.ELEMENT_NODE) {
      range.selectNodeContents(previous);
      range.collapse(false);
    } else {
      range.setStartBefore(el);
      range.collapse(true);
    }
    const rects = range.getClientRects();
    if (rects.length > 0) return rects[rects.length - 1]!;
  }

  const range = document.createRange();
  range.setStartBefore(el);
  range.collapse(true);
  const rects = range.getClientRects();
  return rects[0] ?? null;
}

function layoutDivider(el: HTMLElement): void {
  const svg = el.querySelector('.document-page-divider__rule');
  const path = svg?.querySelector('path');
  const label = el.querySelector('.document-page-divider__label');
  if (
    !(svg instanceof SVGSVGElement) ||
    !(path instanceof SVGPathElement) ||
    !(label instanceof HTMLElement)
  ) {
    return;
  }

  const page = pageBox(el);
  const prose = el.closest('.ProseMirror');
  if (!page || !(prose instanceof HTMLElement)) return;

  const proseRect = prose.getBoundingClientRect();
  const styles = getComputedStyle(prose);
  const contentLeft = proseRect.left + parsePx(styles.paddingLeft);
  const contentRight = proseRect.right - parsePx(styles.paddingRight);
  const inline = el.classList.contains(PAGE_DIVIDER_INLINE_CLASS);
  const line = inline
    ? (caretRectBefore(el) ?? el.getBoundingClientRect())
    : el.getBoundingClientRect();
  const widget = el.getBoundingClientRect();

  const geo = dividerPath({
    pageWidthPx: page.width,
    breakXPx: line.left - page.left,
    lineHeightPx: line.height,
    inline,
    contentInsetLeftPx: contentLeft - page.left,
    contentInsetRightPx: page.right - contentRight,
  });

  const svgTop =
    geo.pin === 'line-top'
      ? line.top - RULE_AIR_PX
      : geo.pin === 'line-bottom'
        ? line.bottom + RULE_AIR_PX
        : (line.top + line.bottom) / 2;

  svg.setAttribute('width', String(geo.widthPx));
  svg.setAttribute('height', String(geo.heightPx));
  svg.setAttribute('viewBox', `0 0 ${geo.widthPx} ${geo.heightPx}`);
  path.setAttribute('d', geo.d);
  svg.style.left = `${page.left - widget.left}px`;
  svg.style.top = `${svgTop - widget.top}px`;

  label.style.left = `${page.right - widget.left - LABEL_INSET_PX}px`;
  label.style.top = `${svgTop - widget.top}px`;
  el.classList.toggle(PAGE_DIVIDER_ELBOW_CLASS, geo.elbow);
}

/** Paint every scroll divider: full-page overlay, elbow when a line is cut. */
export function layoutScrollPageDividers(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(`.${PAGE_DIVIDER_CLASS}`).forEach(layoutDivider);
}
