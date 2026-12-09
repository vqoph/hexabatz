import type { EditorView } from '@tiptap/pm/view';
import { noteIdFromNoteLinkElement } from '@/lib/editor/safe-editor-link';
import {
  CHAPTER_ENDNOTES_ATTR,
  CHAPTER_ENDNOTES_TOGGLE_ATTR,
} from '@/lib/document-layout/chapter-endnotes-attrs';

/**
 * Facing mirrors are inert clones (no TipTap listeners). Forward interactive
 * hits to the hidden source, or activate a citation directly.
 */
export function handleFacingMirrorClick(
  view: EditorView,
  target: HTMLElement,
  activateNoteLink: (view: EditorView, noteId: string) => void,
): boolean {
  if (!target.closest('.document-page-sheet__mirror')) return false;

  const noteLink = target.closest('[data-note-link]');
  if (noteLink instanceof HTMLElement) {
    const noteId = noteIdFromNoteLinkElement(noteLink);
    if (!noteId) return false;
    activateNoteLink(view, noteId);
    return true;
  }

  const endnote = target.closest('[data-chapter-endnote-id]');
  if (endnote instanceof HTMLElement) {
    const noteId = endnote.getAttribute('data-chapter-endnote-id');
    if (!noteId) return false;
    const real = view.dom.querySelector(`[data-chapter-endnote-id="${CSS.escape(noteId)}"]`);
    if (!(real instanceof HTMLElement)) return false;
    real.click();
    return true;
  }

  const toggle = target.closest(`[${CHAPTER_ENDNOTES_TOGGLE_ATTR}]`);
  if (toggle instanceof HTMLElement) {
    const mirrorRoot = toggle.closest(`[${CHAPTER_ENDNOTES_ATTR}]`);
    const pos = mirrorRoot?.getAttribute('data-endnotes-pos');
    if (pos === null || pos === undefined) return false;
    const real = view.dom.querySelector(
      `[${CHAPTER_ENDNOTES_ATTR}][data-endnotes-pos="${CSS.escape(pos)}"] [${CHAPTER_ENDNOTES_TOGGLE_ATTR}]`,
    );
    if (!(real instanceof HTMLElement)) return false;
    real.click();
    return true;
  }

  return false;
}
