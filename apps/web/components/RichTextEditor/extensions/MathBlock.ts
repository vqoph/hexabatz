import { Node, mergeAttributes } from '@tiptap/core';
import { emitMathBlock, matchMathBlockPrefix } from 'ts-shared';
import { mountLatex } from '../markdown/mathRender';

export type MathBlockAttrs = {
  latex: string;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    mathBlock: {
      insertMathBlock: (latex: string) => ReturnType;
      updateMathBlock: (latex: string) => ReturnType;
    };
  }
}

/** Display TeX math block. Wire: `$$\n…\n$$` (core emitters/matchers). */
export const MathBlock = Node.create({
  name: 'mathBlock',

  group: 'block',
  atom: true,
  selectable: true,
  defining: true,

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-latex') ?? '',
        renderHTML: (attributes: MathBlockAttrs) => ({
          'data-latex': attributes.latex,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-math-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-math-block': '',
        class: 'document-math-block',
        contenteditable: 'false',
      }),
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'document-math-block';
      dom.setAttribute('data-math-block', '');
      dom.setAttribute('contenteditable', 'false');
      const render = (latex: string) => {
        dom.setAttribute('data-latex', latex);
        mountLatex(dom, latex, true);
      };
      render(typeof node.attrs.latex === 'string' ? node.attrs.latex : '');
      return {
        dom,
        update: (updated) => {
          if (updated.type.name !== 'mathBlock') return false;
          render(typeof updated.attrs.latex === 'string' ? updated.attrs.latex : '');
          return true;
        },
      };
    };
  },

  markdownTokenizer: {
    name: 'mathBlock',
    level: 'block' as const,
    start(src: string) {
      const idx = src.indexOf('$$');
      return idx;
    },
    tokenize(src: string) {
      const match = matchMathBlockPrefix(src.trimStart());
      if (!match) return undefined;
      const leading = src.length - src.trimStart().length;
      return {
        type: 'mathBlock',
        raw: src.slice(0, leading) + match.raw,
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
    return helpers.createNode('mathBlock', { latex }, []);
  },

  renderMarkdown: (node) => {
    const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
    return emitMathBlock(latex);
  },

  addCommands() {
    return {
      insertMathBlock:
        (latex: string) =>
        ({ commands }) => {
          const trimmed = latex.trim();
          if (!trimmed) return false;
          return commands.insertContent({
            type: this.name,
            attrs: { latex: trimmed },
          });
        },
      updateMathBlock:
        (latex: string) =>
        ({ commands }) => {
          const trimmed = latex.trim();
          if (!trimmed) return false;
          return commands.updateAttributes(this.name, { latex: trimmed });
        },
    };
  },
});
