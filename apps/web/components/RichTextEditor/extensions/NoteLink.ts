import Link from '@tiptap/extension-link';
import { mergeAttributes } from '@tiptap/core';
import { isNoteLinkHref, noteIdFromHref } from '@/lib/editor/safe-editor-link';
import { DOCUMENT_INTERACTIVE_ATTR } from '../helpers/documentInteractive';

/**
 * Link extension that styles `note:` references as typographic superscript citations.
 * Rendered as a non-navigating span so mobile browsers never follow `note:` or `#` hrefs.
 */
export const NoteLink = Link.extend({
  name: 'link',

  renderHTML({ HTMLAttributes }) {
    const href = typeof HTMLAttributes.href === 'string' ? HTMLAttributes.href : '';
    if (isNoteLinkHref(href)) {
      const noteId = noteIdFromHref(href);
      const { href: _wireHref, ...rest } = HTMLAttributes;
      return [
        'span',
        mergeAttributes(rest, {
          'data-note-id': noteId ?? '',
          class: 'document-note-link',
          'data-note-link': '',
          [DOCUMENT_INTERACTIVE_ATTR]: '',
          'data-testid': 'note-link',
          role: 'link',
          tabindex: '-1',
        }),
        0,
      ];
    }
    return ['a', mergeAttributes(HTMLAttributes), 0];
  },
});
