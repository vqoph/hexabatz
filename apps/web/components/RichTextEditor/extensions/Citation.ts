import { Node, mergeAttributes } from '@tiptap/core';
import { emitCitation, matchCitationPrefix, pandocInlineStart } from 'ts-shared';

export type CitationAttrs = {
  key: string;
  locator: string | null;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    citation: {
      insertCitation: (key: string, locator?: string | null) => ReturnType;
    };
  }
}

/**
 * Bibliographic citation atom (not a note link).
 * Wire: `[@key]` / `[@key, p. 42]` via core emitters/matchers.
 */
export const Citation = Node.create({
  name: 'citation',

  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      key: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-cite-key') ?? '',
        renderHTML: (attributes: CitationAttrs) => ({
          'data-cite-key': attributes.key,
        }),
      },
      locator: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-cite-locator'),
        renderHTML: (attributes: CitationAttrs) =>
          attributes.locator ? { 'data-cite-locator': attributes.locator } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-citation]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const key = typeof node.attrs.key === 'string' ? node.attrs.key : '';
    const locator =
      typeof node.attrs.locator === 'string' && node.attrs.locator ? node.attrs.locator : null;
    const label = locator ? `[@${key}, ${locator}]` : `[@${key}]`;
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-citation': '',
        class: 'document-citation',
        contenteditable: 'false',
        title: label,
      }),
      label,
    ];
  },

  markdownTokenizer: {
    name: 'citation',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'citation');
    },
    tokenize(src: string) {
      const match = matchCitationPrefix(src);
      if (!match) return undefined;
      return {
        type: 'citation',
        raw: match.raw,
        key: match.key,
        locator: match.locator ?? null,
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    const key = typeof token.key === 'string' ? token.key : '';
    const locator =
      typeof token.locator === 'string' && token.locator.length > 0 ? token.locator : null;
    return helpers.createNode('citation', { key, locator }, []);
  },

  renderMarkdown: (node) => {
    const key = typeof node.attrs?.key === 'string' ? node.attrs.key : '';
    const locator =
      typeof node.attrs?.locator === 'string' && node.attrs.locator ? node.attrs.locator : null;
    return emitCitation(key, locator);
  },

  addCommands() {
    return {
      insertCitation:
        (key: string, locator?: string | null) =>
        ({ commands }) => {
          const trimmed = key.trim();
          if (!trimmed) return false;
          const loc = locator?.trim() || null;
          return commands.insertContent({
            type: this.name,
            attrs: { key: trimmed, locator: loc },
          });
        },
    };
  },
});
