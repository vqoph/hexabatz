import { Mark, mergeAttributes } from '@tiptap/core';
import { emitSubscript, matchSubscriptPrefix, pandocInlineStart } from 'ts-shared';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    subscript: {
      setSubscript: () => ReturnType;
      toggleSubscript: () => ReturnType;
      unsetSubscript: () => ReturnType;
    };
  }
}

/**
 * Pandoc subscript mark. Wire: `~text~`.
 * Core matchers refuse `~~` so strikethrough wins Pandoc tilde order.
 */
export const Subscript = Mark.create({
  name: 'subscript',

  parseHTML() {
    return [{ tag: 'sub' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['sub', mergeAttributes(HTMLAttributes, { class: 'document-subscript' }), 0];
  },

  markdownTokenizer: {
    name: 'subscript',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'subscript');
    },
    tokenize(src: string, _tokens, lexer) {
      const match = matchSubscriptPrefix(src);
      if (!match) return undefined;
      return {
        type: 'subscript',
        raw: match.raw,
        text: match.text,
        tokens: lexer.inlineTokens(match.text),
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    return helpers.applyMark('subscript', helpers.parseInline(token.tokens || []));
  },

  renderMarkdown: (node, helpers) => {
    return emitSubscript(helpers.renderChildren(node));
  },

  addCommands() {
    return {
      setSubscript:
        () =>
        ({ commands }) =>
          commands.setMark(this.name),
      toggleSubscript:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
      unsetSubscript:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
