import { Node, mergeAttributes } from '@tiptap/core';
import { emitMathInline, matchMathInlinePrefix, pandocInlineStart } from 'ts-shared';
import { mountLatex } from '../markdown/mathRender';

export type MathInlineAttrs = {
  latex: string;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    mathInline: {
      insertMathInline: (latex: string) => ReturnType;
      updateMathInline: (latex: string) => ReturnType;
    };
  }
}

/** Inline TeX math atom. Wire: `$…$` (core emitters/matchers). */
export const MathInline = Node.create({
  name: 'mathInline',

  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-latex') ?? '',
        renderHTML: (attributes: MathInlineAttrs) => ({
          'data-latex': attributes.latex,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-math-inline]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-math-inline': '',
        class: 'document-math-inline',
        contenteditable: 'false',
      }),
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span');
      dom.className = 'document-math-inline';
      dom.setAttribute('data-math-inline', '');
      dom.setAttribute('contenteditable', 'false');
      const render = (latex: string) => {
        dom.setAttribute('data-latex', latex);
        mountLatex(dom, latex, false);
      };
      render(typeof node.attrs.latex === 'string' ? node.attrs.latex : '');
      return {
        dom,
        update: (updated) => {
          if (updated.type.name !== 'mathInline') return false;
          render(typeof updated.attrs.latex === 'string' ? updated.attrs.latex : '');
          return true;
        },
      };
    };
  },

  markdownTokenizer: {
    name: 'mathInline',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'mathInline');
    },
    tokenize(src: string) {
      const match = matchMathInlinePrefix(src);
      if (!match) return undefined;
      return {
        type: 'mathInline',
        raw: match.raw,
        latex: match.text,
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    const latex =
      typeof token.latex === 'string'
        ? token.latex
        : typeof token.text === 'string'
          ? token.text
          : '';
    return helpers.createNode('mathInline', { latex }, []);
  },

  renderMarkdown: (node) => {
    const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
    return emitMathInline(latex);
  },

  addCommands() {
    return {
      insertMathInline:
        (latex: string) =>
        ({ commands }) => {
          const trimmed = latex.trim();
          if (!trimmed) return false;
          return commands.insertContent({
            type: this.name,
            attrs: { latex: trimmed },
          });
        },
      updateMathInline:
        (latex: string) =>
        ({ commands }) => {
          const trimmed = latex.trim();
          if (!trimmed) return false;
          return commands.updateAttributes(this.name, { latex: trimmed });
        },
    };
  },
});
