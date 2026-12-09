import type { Editor } from '@tiptap/react';
import { requireHexabatzCoreWasm } from 'ts-shared';
import { nextAnimationFrame, pageFlowSettle } from '../editWindow/pageFlowSettle';
import { scrollPosToViewportOffset } from './viewportAnchor';

/** Default gap between chapter/heading top and scrollport top (px). */
export const OUTLINE_SCROLL_OFFSET_FROM_TOP = 8;

/**
 * Resolve a 1-based markdown line to a TipTap position for chapter markers,
 * headings, or note links. Line classification lives in hexabatz-core.
 */
export function findPosForMarkdownLine(
  editor: Editor,
  markdown: string,
  line: number,
): number | null {
  const target = requireHexabatzCoreWasm().resolveOutlineLineTarget(markdown, line);
  if (!target) return null;

  switch (target.kind) {
    case 'chapterMarker':
      return findNthNodePos(editor, 'chapterMarker', target.index);
    case 'heading':
      return findNthNodePos(editor, 'heading', target.index);
    case 'noteLink':
      return findNoteLinkPos(editor, `note:${target.noteId}`);
  }
}

function findNthNodePos(editor: Editor, typeName: string, index: number): number | null {
  let seen = 0;
  let found: number | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.type.name !== typeName) return undefined;
    if (seen === index) {
      found = pos;
      return false;
    }
    seen += 1;
    return undefined;
  });
  return found;
}

function findNoteLinkPos(editor: Editor, href: string): number | null {
  let found: number | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (!node.isText) return undefined;
    const linkMark = node.marks.find(
      (mark) => mark.type.name === 'link' && mark.attrs.href === href,
    );
    if (linkMark) {
      found = pos;
      return false;
    }
    return undefined;
  });
  return found;
}

function resolveScrollRoot(editor: Editor): HTMLElement | null {
  const canvas = editor.view.dom.closest('.document-page-canvas');
  return canvas instanceof HTMLElement ? canvas : null;
}

function isPagesViewMode(scrollRoot: HTMLElement | null): boolean {
  return scrollRoot?.getAttribute('data-view-mode') === 'pages';
}

export type ScrollVisualEditorToMarkdownLineOptions = {
  scrollBehavior?: ScrollBehavior;
  scrollRoot?: HTMLElement | null;
  /** Distance from scrollport top (default OUTLINE_SCROLL_OFFSET_FROM_TOP). */
  offsetFromTop?: number;
  signal?: AbortSignal;
  /**
   * True when edit-window just remounted a new markdown slice. Requires at least
   * one page-flow event before scrolling (new-slice geometry).
   */
  remountedSlice?: boolean;
};

function focusMarkdownLine(editor: Editor, pos: number): void {
  const node = editor.state.doc.nodeAt(pos);
  const chain = editor.chain().focus();
  if (node?.isAtom || node?.type.name === 'chapterMarker') {
    chain.setNodeSelection(pos);
  } else if (node?.isText) {
    chain.setTextSelection(pos);
  } else {
    const inner = Math.min(pos + 1, editor.state.doc.content.size);
    chain.setTextSelection(inner);
  }
  chain.run();
}

function applyScrollToPos(
  editor: Editor,
  scrollRoot: HTMLElement | null,
  pos: number,
  offsetFromTop: number,
  scrollBehavior: ScrollBehavior,
): void {
  if (scrollRoot) {
    scrollPosToViewportOffset(editor.view, scrollRoot, pos, offsetFromTop, scrollBehavior);
    return;
  }
  const dom = editor.view.nodeDOM(pos);
  const el = dom instanceof HTMLElement ? dom : dom instanceof Text ? dom.parentElement : null;
  el?.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
}

/**
 * Sequential outline / chapter jump after edit-window mount:
 * 1. Focus the target node in the (already remounted) TipTap doc
 * 2. (pages) await page-flow settle on the NEW slice — require a real measure
 * 3. Scroll once with settled coords
 * 4. (pages) confirm: re-scroll if late page-flow arrives, then quiet
 *
 * Returns false when the line cannot be resolved. Throws AbortError when cancelled.
 */
export async function scrollVisualEditorToMarkdownLine(
  editor: Editor,
  markdown: string,
  line: number,
  options?: ScrollVisualEditorToMarkdownLineOptions,
): Promise<boolean> {
  const pos = findPosForMarkdownLine(editor, markdown, line);
  if (pos === null) return false;

  const scrollBehavior = options?.scrollBehavior ?? 'smooth';
  const scrollRoot = options?.scrollRoot ?? resolveScrollRoot(editor);
  const offsetFromTop = options?.offsetFromTop ?? OUTLINE_SCROLL_OFFSET_FROM_TOP;
  const signal = options?.signal;
  const remountedSlice = options?.remountedSlice === true;

  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('Aborted', 'AbortError');
  }

  focusMarkdownLine(editor, pos);

  if (scrollRoot && isPagesViewMode(scrollRoot)) {
    if (remountedSlice) {
      // After edit-window remount the first useful measure can take seconds —
      // never quiet-settle before it.
      await pageFlowSettle({
        container: scrollRoot,
        repeatUntilTimeout: true,
        requireEvent: true,
        stableGeometry: true,
        maxMs: 450,
        signal,
      });
    } else {
      // In-place jump (citation back, outline within the mounted slice): chrome
      // is already settled — do not wait a quiet window before scrolling.
      await nextAnimationFrame();
    }

    if (signal?.aborted) {
      throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    }

    applyScrollToPos(editor, scrollRoot, pos, offsetFromTop, scrollBehavior);

    // Confirm: re-scroll if a late measure arrives, then quiet before callers
    // dismiss loaders. In-place jumps use a short window so back-nav feels instant.
    await pageFlowSettle({
      container: scrollRoot,
      repeatUntilTimeout: true,
      requireEvent: false,
      stableGeometry: true,
      maxMs: remountedSlice ? 450 : 50,
      onPageFlow: () => {
        applyScrollToPos(editor, scrollRoot, pos, offsetFromTop, scrollBehavior);
      },
      signal,
    });

    return true;
  }

  await nextAnimationFrame();
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('Aborted', 'AbortError');
  }
  applyScrollToPos(editor, scrollRoot, pos, offsetFromTop, scrollBehavior);
  return true;
}
