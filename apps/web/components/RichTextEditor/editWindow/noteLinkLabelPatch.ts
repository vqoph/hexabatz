import type { Editor } from '@tiptap/core';
import type { Mark } from '@tiptap/pm/model';
import { noteIdFromHref } from '@/lib/editor/safe-editor-link';
import { findNoteLinks } from '@/lib/notes/note-citation-style';

/**
 * True when `next` is `previous` with only note link labels renumbered
 * (what `renumberNoteLinks` produces after a note is inserted).
 * Compares non-link text and note ids via {@link findNoteLinks} — does not rebuild links.
 */
export function isNoteLabelOnlyChange(previous: string, next: string): boolean {
  if (previous === next) return false;
  const prevLinks = findNoteLinks(previous);
  const nextLinks = findNoteLinks(next);
  if (prevLinks.length !== nextLinks.length) return false;

  let prevCursor = 0;
  let nextCursor = 0;
  for (let index = 0; index < prevLinks.length; index += 1) {
    const prevLink = prevLinks[index];
    const nextLink = nextLinks[index];
    if (prevLink === undefined || nextLink === undefined) return false;
    if (prevLink.noteId !== nextLink.noteId) return false;
    if (previous.slice(prevCursor, prevLink.start) !== next.slice(nextCursor, nextLink.start)) {
      return false;
    }
    prevCursor = prevLink.end;
    nextCursor = nextLink.end;
  }
  return previous.slice(prevCursor) === next.slice(nextCursor);
}

type NoteLinkText = {
  from: number;
  to: number;
  noteId: string;
  text: string;
  marks: readonly Mark[];
};

function collectNoteLinkTexts(editor: Editor): NoteLinkText[] {
  const found: NoteLinkText[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText || node.text === undefined) return;
    const mark = node.marks.find((m) => m.type.name === 'link');
    const href: unknown = mark?.attrs.href;
    if (typeof href !== 'string') return;
    const noteId = noteIdFromHref(href);
    if (noteId === null) return;
    found.push({
      from: pos,
      to: pos + node.nodeSize,
      noteId,
      text: node.text,
      marks: node.marks,
    });
  });
  return found;
}

/**
 * Rewrites note link labels inside TipTap to match `mounted` without replacing
 * the document, so caret and scroll position survive a renumber. Returns false
 * (editor untouched) when the editor's note links do not line up with `mounted`.
 */
export function applyNoteLinkLabels(editor: Editor, mounted: string): boolean {
  const expected = findNoteLinks(mounted);
  const texts = collectNoteLinkTexts(editor);
  if (expected.length !== texts.length) return false;
  if (expected.some((link, index) => link.noteId !== texts[index]?.noteId)) return false;

  const { tr, schema } = editor.state;
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const current = texts[index];
    const label = expected[index]?.label;
    if (current === undefined || label === undefined || current.text === label) continue;
    tr.replaceWith(current.from, current.to, schema.text(label, current.marks));
  }
  if (!tr.docChanged) return true;
  tr.setMeta('addToHistory', false);
  tr.setMeta('preventUpdate', true);
  editor.view.dispatch(tr);
  return true;
}
