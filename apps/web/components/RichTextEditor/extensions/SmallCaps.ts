import { Mark, mergeAttributes } from '@tiptap/core';
import { emitSmallcaps, matchSmallcapsPrefix, pandocInlineStart } from 'ts-shared';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    smallcaps: {
      setSmallcaps: () => ReturnType;
      toggleSmallcaps: () => ReturnType;
      unsetSmallcaps: () => ReturnType;
    };
  }
}

/** Pandoc small-caps span. Wire: `[text]{.smallcaps}`. */
export const SmallCaps = Mark.create({
  name: 'smallcaps',

  parseHTML() {
    return [
      { tag: 'span.document-smallcaps' },
      {
        tag: 'span',
        getAttrs: (el) =>
          el instanceof HTMLElement && el.classList.contains('document-smallcaps') ? {} : false,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        class: 'document-smallcaps',
        'data-smallcaps': '',
      }),
      0,
    ];
  },

  markdownTokenizer: {
    name: 'smallcaps',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'smallcaps');
    },
    tokenize(src: string, _tokens, lexer) {
      const match = matchSmallcapsPrefix(src);
      if (!match) return undefined;
      return {
        type: 'smallcaps',
        raw: match.raw,
        text: match.text,
        tokens: lexer.inlineTokens(match.text),
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    return helpers.applyMark('smallcaps', helpers.parseInline(token.tokens || []));
  },

  renderMarkdown: (node, helpers) => {
    return emitSmallcaps(helpers.renderChildren(node));
  },

  addCommands() {
    return {
      setSmallcaps:
        () =>
        ({ commands }) =>
          commands.setMark(this.name),
      toggleSmallcaps:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
      unsetSmallcaps:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
