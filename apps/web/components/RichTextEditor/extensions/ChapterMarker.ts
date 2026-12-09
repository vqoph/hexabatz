import { Node, mergeAttributes } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { requireHexabatzCoreWasm } from 'ts-shared';
import { firstMarkdownLine } from '../helpers/markdownLine';
import { escapeChapterTitle } from '../helpers/markdownWire';
import { ChapterMarkerView } from './ChapterMarkerView';

export type ChapterMarkerAttrs = {
  title: string;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    chapterMarker: {
      insertChapterMarker: (title: string) => ReturnType;
      updateChapterMarkerTitle: (title: string) => ReturnType;
    };
  }
}

function emitChapterMarker(title: string): string {
  return requireHexabatzCoreWasm().chapterMarker(title);
}

/**
 * Atomic chapter break matching the shared subset:
 * `<!-- section: chapter title="…" -->`
 */
export const ChapterMarker = Node.create({
  name: 'chapterMarker',

  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      title: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-title') ?? '',
        renderHTML: (attributes: ChapterMarkerAttrs) => ({
          'data-title': attributes.title,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-chapter-marker]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-chapter-marker': '',
        'data-testid': 'chapter-marker',
        class: 'document-chapter-marker',
        contenteditable: 'false',
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChapterMarkerView);
  },

  markdownTokenizer: {
    name: 'chapterMarker',
    level: 'block' as const,
    start(src: string) {
      const core = requireHexabatzCoreWasm();
      let offset = 0;
      while (offset <= src.length) {
        const nl = src.indexOf('\n', offset);
        const lineEnd = nl === -1 ? src.length : nl;
        const line = src.slice(offset, lineEnd);
        if (core.isChapterMarkerLine(line)) return offset;
        if (nl === -1) break;
        offset = nl + 1;
      }
      return -1;
    },
    tokenize(src: string) {
      const core = requireHexabatzCoreWasm();
      const line = firstMarkdownLine(src);
      if (!core.isChapterMarkerLine(line)) return undefined;
      const title = core.chapterTitleFromLine(line) ?? '';
      const raw = src.startsWith(`${line}\n`) ? `${line}\n` : line;
      return {
        type: 'chapterMarker',
        raw,
        title,
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    const title =
      typeof token.title === 'string'
        ? token.title
        : typeof token.attrs?.title === 'string'
          ? token.attrs.title
          : '';
    return helpers.createNode('chapterMarker', { title }, []);
  },

  renderMarkdown: (node) => {
    const title = typeof node.attrs?.title === 'string' ? node.attrs.title : '';
    return emitChapterMarker(title);
  },

  addCommands() {
    return {
      insertChapterMarker:
        (title: string) =>
        ({ commands }) => {
          const escaped = escapeChapterTitle(title);
          if (!escaped) return false;
          return commands.insertContent({
            type: this.name,
            attrs: { title: escaped },
          });
        },
      updateChapterMarkerTitle:
        (title: string) =>
        ({ state, commands }) => {
          const escaped = escapeChapterTitle(title);
          if (!escaped) return false;
          const { selection } = state;
          if (selection instanceof NodeSelection && selection.node.type.name === this.name) {
            return commands.updateAttributes(this.name, { title: escaped });
          }
          const { $from } = selection;
          for (let depth = $from.depth; depth >= 0; depth -= 1) {
            const node = $from.node(depth);
            if (node.type.name === this.name) {
              const pos = $from.before(depth);
              return commands.command(({ tr, dispatch }) => {
                if (dispatch) {
                  tr.setNodeMarkup(pos, undefined, {
                    ...node.attrs,
                    title: escaped,
                  });
                }
                return true;
              });
            }
          }
          return false;
        },
    };
  },
});
