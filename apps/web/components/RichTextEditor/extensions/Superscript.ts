import { Mark, mergeAttributes } from '@tiptap/core';
import { emitSuperscript, matchSuperscriptPrefix, pandocInlineStart } from 'ts-shared';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    superscript: {
      setSuperscript: () => ReturnType;
      toggleSuperscript: () => ReturnType;
      unsetSuperscript: () => ReturnType;
    };
  }
}

/** Pandoc superscript mark. Wire: `^text^` (via core emitters/matchers). */
export const Superscript = Mark.create({
  name: 'superscript',

  parseHTML() {
    return [{ tag: 'sup' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['sup', mergeAttributes(HTMLAttributes, { class: 'document-superscript' }), 0];
  },

  markdownTokenizer: {
    name: 'superscript',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'superscript');
    },
    tokenize(src: string, _tokens, lexer) {
      const match = matchSuperscriptPrefix(src);
      if (!match) return undefined;
      return {
        type: 'superscript',
        raw: match.raw,
        text: match.text,
        tokens: lexer.inlineTokens(match.text),
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    return helpers.applyMark('superscript', helpers.parseInline(token.tokens || []));
  },

  renderMarkdown: (node, helpers) => {
    return emitSuperscript(helpers.renderChildren(node));
  },

  addCommands() {
    return {
      setSuperscript:
        () =>
        ({ commands }) =>
          commands.setMark(this.name),
      toggleSuperscript:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
      unsetSuperscript:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
