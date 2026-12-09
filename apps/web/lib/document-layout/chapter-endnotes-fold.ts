import type { EditorView } from '@tiptap/pm/view';
import { CHAPTER_ENDNOTES_ATTR } from './chapter-endnotes-attrs';

/**
 * Scroll-mode fold state: positions the user has explicitly expanded.
 * Missing membership = collapsed (default in Déroulé / scroll).
 */
export const expandedEndnotePositions = new Set<number>();

/** Fired when any chapter endnotes group is folded or unfolded (scroll mode). */
export const DOCUMENT_ENDNOTES_FOLD_EVENT = 'document-endnotes-fold';

export function notifyEndnotesFold(target: EventTarget | null): void {
  const canvas = target instanceof Element ? target.closest('.document-page-canvas') : null;
  (canvas ?? document).dispatchEvent(
    new CustomEvent(DOCUMENT_ENDNOTES_FOLD_EVENT, { bubbles: true }),
  );
}

export function readEndnotesPos(root: Element): number | null {
  const pos = Number(root.getAttribute('data-endnotes-pos'));
  return Number.isFinite(pos) ? pos : null;
}

export function applyCollapsedAttr(root: HTMLElement, collapsed: boolean): void {
  root.setAttribute('data-collapsed', collapsed ? 'true' : 'false');
  const toggle = root.querySelector('.document-chapter-endnotes__toggle');
  if (toggle instanceof HTMLElement) {
    toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }
}

/**
 * Ensure the scroll-mode endnotes group that contains `noteId` is expanded
 * so the row is visible for scroll / flash (list is `display:none` when collapsed).
 */
export function expandChapterEndnotesForNote(view: EditorView, noteId: string): boolean {
  const endnote = view.dom.querySelector(`[data-chapter-endnote-id="${CSS.escape(noteId)}"]`);
  if (!(endnote instanceof HTMLElement)) return false;
  const root = endnote.closest(`[${CHAPTER_ENDNOTES_ATTR}]`);
  if (!(root instanceof HTMLElement)) return true;
  if (root.getAttribute('data-collapsed') !== 'true') return true;

  const pos = readEndnotesPos(root);
  if (pos !== null) expandedEndnotePositions.add(pos);
  applyCollapsedAttr(root, false);
  notifyEndnotesFold(root);
  return true;
}

/** Collapse or expand every endnotes group in the live editor (scroll mode). */
export function setAllChapterEndnotesCollapsed(view: EditorView, collapsed: boolean): void {
  view.dom.querySelectorAll<HTMLElement>(`[${CHAPTER_ENDNOTES_ATTR}]`).forEach((root) => {
    const pos = readEndnotesPos(root);
    if (pos === null) return;
    if (collapsed) expandedEndnotePositions.delete(pos);
    else expandedEndnotePositions.add(pos);
    applyCollapsedAttr(root, collapsed);
  });
  notifyEndnotesFold(view.dom);
}

export function areAllChapterEndnotesCollapsed(view: EditorView): boolean {
  const roots = view.dom.querySelectorAll(`[${CHAPTER_ENDNOTES_ATTR}]`);
  if (roots.length === 0) return false;
  return Array.from(roots).every((root) => root.getAttribute('data-collapsed') === 'true');
}

export function hasChapterEndnotes(view: EditorView): boolean {
  return view.dom.querySelector(`[${CHAPTER_ENDNOTES_ATTR}]`) !== null;
}
