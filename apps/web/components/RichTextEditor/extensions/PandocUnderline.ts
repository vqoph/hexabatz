import { Mark, mergeAttributes } from '@tiptap/core';
import { emitUnderlineSpan, matchUnderlineSpanPrefix, pandocInlineStart } from 'ts-shared';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    underline: {
      setUnderline: () => ReturnType;
      toggleUnderline: () => ReturnType;
      unsetUnderline: () => ReturnType;
    };
  }
}

/** Pandoc underline span. Wire: `[text]{.underline}` (not `++text++`). */
export const PandocUnderline = Mark.create({
  name: 'underline',

  parseHTML() {
    return [
      { tag: 'u' },
      {
        style: 'text-decoration',
        consuming: false,
        getAttrs: (style) =>
          typeof style === 'string' && style.includes('underline') ? {} : false,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['u', mergeAttributes(HTMLAttributes, { class: 'document-underline' }), 0];
  },

  markdownTokenizer: {
    name: 'underline',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'underline');
    },
    tokenize(src: string, _tokens, lexer) {
      const match = matchUnderlineSpanPrefix(src);
      if (!match) return undefined;
      return {
        type: 'underline',
        raw: match.raw,
        text: match.text,
        tokens: lexer.inlineTokens(match.text),
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    return helpers.applyMark('underline', helpers.parseInline(token.tokens || []));
  },

  renderMarkdown: (node, helpers) => {
    return emitUnderlineSpan(helpers.renderChildren(node));
  },

  addCommands() {
    return {
      setUnderline:
        () =>
        ({ commands }) =>
          commands.setMark(this.name),
      toggleUnderline:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
      unsetUnderline:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },

  addKeyboardShortcuts() {
    return {
      'Mod-u': () => this.editor.commands.toggleUnderline(),
    };
  },
});
