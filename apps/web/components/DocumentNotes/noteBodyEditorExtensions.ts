import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import type { AnyExtension } from '@tiptap/core';

/**
 * TipTap extensions for the note-body markdown subset:
 * bold, italic, bullet/ordered lists, paragraphs.
 */
export function createNoteBodyEditorExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: false,
      bold: {},
      italic: {},
      bulletList: {},
      orderedList: {},
      listItem: {},
      listKeymap: {},
      paragraph: {},
      undoRedo: {},
      blockquote: false,
      code: false,
      codeBlock: false,
      strike: false,
      horizontalRule: false,
      underline: false,
      hardBreak: {},
      dropcursor: false,
      gapcursor: false,
      trailingNode: false,
      link: false,
    }),
    Markdown,
  ];
}
