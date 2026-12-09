import type { Editor, JSONContent } from '@tiptap/core';
import type { Fragment, Node as ProseMirrorNode } from '@tiptap/pm/model';

export type SelectionPostItMode = 'single' | 'splitList';

export type SelectionPostItDraft = {
  title: string;
  body: string;
};

/** Derive a short card title from the first non-empty line of a markdown body. */
export function titleFromCardBody(body: string): string {
  const line =
    body
      .split('\n')
      .find((l) => l.trim().length > 0)
      ?.trim() ?? '';
  const stripped = line
    .replace(/^#+\s*/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/\*\*|__/g, '')
    .trim()
    .slice(0, 120);
  return stripped;
}

function serializeFragment(editor: Editor, fragment: Fragment): string {
  const content = fragment.toJSON() as JSONContent[];
  if (!content || content.length === 0) {
    return '';
  }
  const manager = editor.storage.markdown?.manager;
  if (!manager) {
    return fragment.textBetween(0, fragment.size, '\n').trim();
  }
  return manager.serialize({ type: 'doc', content }).trim();
}

/** List items whose node range intersects the current selection. */
export function selectedListItems(editor: Editor): ProseMirrorNode[] {
  const { from, to, empty } = editor.state.selection;
  if (empty) return [];

  const items: ProseMirrorNode[] = [];
  editor.state.doc.nodesBetween(from, to, (node) => {
    if (node.type.name === 'listItem') {
      items.push(node);
    }
  });
  return items;
}

export function selectionHasMultipleListItems(editor: Editor): boolean {
  return selectedListItems(editor).length >= 2;
}

function bodiesFromSelection(editor: Editor, mode: SelectionPostItMode): string[] {
  const { empty } = editor.state.selection;
  if (empty) return [];

  if (mode === 'splitList') {
    const items = selectedListItems(editor);
    if (items.length < 2) return [];
    return items
      .map((item) => serializeFragment(editor, item.content))
      .filter((body) => body.length > 0);
  }

  const slice = editor.state.selection.content();
  const body = serializeFragment(editor, slice.content);
  return body.length > 0 ? [body] : [];
}

/** Build card drafts from the current TipTap selection (copy, does not mutate). */
export function draftsFromSelection(
  editor: Editor,
  mode: SelectionPostItMode,
): SelectionPostItDraft[] {
  return bodiesFromSelection(editor, mode).map((body) => ({
    title: '',
    body,
  }));
}
