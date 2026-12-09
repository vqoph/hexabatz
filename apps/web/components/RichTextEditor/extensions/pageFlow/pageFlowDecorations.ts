import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { PaginationBreak } from 'ts-shared';
import { createPageFlowSpacer } from './pageFlowMeasure';
import { createScrollPageDivider } from './pageFlowDivider';
import type { PageFlowContext } from './pageFlowContext';

export function breaksEqual(a: PaginationBreak[], b: PaginationBreak[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, index) => {
    const other = b[index]!;
    return (
      item.pos === other.pos &&
      Math.abs(item.trailingSpacePx - other.trailingSpacePx) < 0.5 &&
      item.kind === other.kind &&
      Math.abs((item.offsetInBoxPx ?? 0) - (other.offsetInBoxPx ?? 0)) < 0.5
    );
  });
}

/**
 * Transparent gap that pushes overflow onto the next sheet.
 *
 * Must stay phrasing-level (`inline-block`, not `display:block` / `<div>`):
 * mid-paragraph breaks inject the widget inside a `<p>`, and contenteditable
 * will hoist real block boxes out of the paragraph — the spacer then lands
 * after the whole block while text keeps flowing across the sheet gap.
 */
export function createSpacer(
  heightPx: number,
  options?: {
    marginTopPx?: number;
    widthPx?: number;
    clear?: 'left' | 'none';
    float?: 'left' | 'none';
    className?: string;
  },
): HTMLElement {
  return createPageFlowSpacer(heightPx, options);
}

/**
 * Mid-paragraph breaks land inside `<p>` (dialogue, justified body text).
 * Block widgets (`<div>`) are hoisted out of the paragraph and break layout.
 */
export function breakIsInsideTextblock(doc: ProseMirrorNode, pos: number): boolean {
  if (pos <= 0 || pos > doc.content.size) return false;
  const $pos = doc.resolve(pos);
  return $pos.parent.isTextblock && $pos.parentOffset > 0;
}

/**
 * Widget insertion pos for a page break.
 *
 * A break at the first character of a textblock (`parentOffset === 0`) must not
 * inject an inline spacer inside the `<p>`: dialogue paints the leading em dash
 * with `::before`, which would stay on the previous sheet while the text is
 * pushed — an orphan tiret. Place the widget before the textblock instead so
 * the marker and text move together.
 */
export function resolvePageFlowWidgetPos(doc: ProseMirrorNode, pos: number): number {
  if (pos <= 0 || pos > doc.content.size) return pos;
  const $pos = doc.resolve(pos);
  if ($pos.parent.isTextblock && $pos.parentOffset === 0) {
    return $pos.before($pos.depth);
  }
  return pos;
}

/**
 * Pages mode always uses single-column vertical spacers. Facing layout is a
 * read-only spread preview of sheet chrome over that same column —
 * never TipTap float/wedge 2D spacers.
 */
export function buildDecorations(
  doc: ProseMirrorNode,
  breaks: PaginationBreak[],
  context: PageFlowContext,
  folioBase = 0,
): DecorationSet {
  if (breaks.length === 0) return DecorationSet.empty;

  const pagesMode = context.viewMode === 'pages';
  const widgets: Decoration[] = [];
  breaks.forEach((pageBreak, index) => {
    if (pageBreak.kind === 'endnotes') {
      if (pagesMode) return;
      const previous = breaks[index - 1];
      if (previous?.kind === 'endnotes' && previous.pos === pageBreak.pos) {
        return;
      }
    }
    const folio = folioBase + index + 1;
    const widgetPos = resolvePageFlowWidgetPos(doc, pageBreak.pos);
    const inlineBreak = breakIsInsideTextblock(doc, widgetPos);
    const heightPx = pageBreak.trailingSpacePx + context.pageTransitionPx;
    const heightKey = Math.round(heightPx);
    const keyBase = `page-flow-${context.viewMode}-${folio}-${context.layoutEpoch}-${inlineBreak ? 'inline' : 'block'}-${heightKey}`;

    widgets.push(
      Decoration.widget(
        widgetPos,
        () => {
          if (!pagesMode) return createScrollPageDivider(folio, inlineBreak);
          return createSpacer(heightPx);
        },
        {
          side: -1,
          key: keyBase,
        },
      ),
    );
  });

  return DecorationSet.create(doc, widgets);
}
