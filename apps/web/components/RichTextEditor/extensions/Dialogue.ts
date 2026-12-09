import { Node, mergeAttributes, textblockTypeInputRule } from '@tiptap/core';
import { canSplit } from '@tiptap/pm/transform';
import { DIALOGUE_MARK, DIALOGUE_MARKDOWN_PREFIX, requireHexabatzCoreWasm } from 'ts-shared';
import { firstMarkdownLine } from '../helpers/markdownLine';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    dialogue: {
      setDialogue: () => ReturnType;
      toggleDialogue: () => ReturnType;
      unsetDialogue: () => ReturnType;
    };
  }
}

/**
 * Dialogue paragraph. Markdown: `— text` (or `--- text` on parse).
 * The em dash is a CSS marker in the visual editor, not document text.
 */
export const Dialogue = Node.create({
  name: 'dialogue',

  group: 'block',
  content: 'inline*',

  parseHTML() {
    // Beat the default paragraph HTML rule (`p`) when parsing `p[data-dialogue]`.
    // Must not set extension-level priority — that makes dialogue the default
    // splitBlock target on Enter for every paragraph.
    return [{ tag: 'p[data-dialogue]', priority: 1100 }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'p',
      mergeAttributes(HTMLAttributes, {
        'data-dialogue': '',
        'data-testid': 'document-dialogue',
        class: 'document-dialogue',
      }),
      0,
    ];
  },

  markdownTokenizer: {
    name: 'dialogue',
    level: 'block' as const,
    start(src: string) {
      const core = requireHexabatzCoreWasm();
      let offset = 0;
      while (offset <= src.length) {
        const nl = src.indexOf('\n', offset);
        const lineEnd = nl === -1 ? src.length : nl;
        const line = src.slice(offset, lineEnd);
        if (core.isDialogueLine(line)) return offset;
        if (nl === -1) break;
        offset = nl + 1;
      }
      return -1;
    },
    tokenize(src: string, _tokens, lexer) {
      const core = requireHexabatzCoreWasm();
      const line = firstMarkdownLine(src);
      if (!core.isDialogueLine(line)) return undefined;
      // trimStart so canonicalize sees `---` at column 0; peel via core.
      const text = core.stripDialoguePrefix(core.canonicalizeDialoguePrefix(line.trimStart()));
      const raw = src.startsWith(`${line}\n`) ? `${line}\n` : line;
      return {
        type: 'dialogue',
        raw,
        text,
        tokens: lexer.inlineTokens(text),
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    const tokens = token.tokens ?? [];
    const content =
      tokens.length > 0
        ? helpers.parseInline(tokens)
        : typeof token.text === 'string' && token.text.length > 0
          ? helpers.parseInline(helpers.tokenizeInline?.(token.text) ?? [])
          : [];
    return helpers.createNode('dialogue', undefined, content);
  },

  renderMarkdown: (node, helpers) => {
    const content = Array.isArray(node.content) ? node.content : [];
    if (content.length === 0) return DIALOGUE_MARK;
    return `${DIALOGUE_MARKDOWN_PREFIX}${helpers.renderChildren(content)}`;
  },

  addCommands() {
    return {
      setDialogue:
        () =>
        ({ commands }) =>
          commands.setNode(this.name),
      toggleDialogue:
        () =>
        ({ commands }) =>
          commands.toggleNode(this.name, 'paragraph'),
      unsetDialogue:
        () =>
        ({ commands }) =>
          commands.setNode('paragraph'),
    };
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { selection } = this.editor.state;
        if (!selection.empty) return false;
        const { $from } = selection;
        if ($from.parent.type.name !== this.name) return false;
        if ($from.parentOffset !== 0) return false;
        return this.editor.commands.setNode('paragraph');
      },
      Enter: () => {
        const { selection } = this.editor.state;
        if (!selection.empty) return false;
        const { $from } = selection;
        if ($from.parent.type.name !== this.name) return false;
        // Empty dialogue → exit to paragraph (same as empty list item).
        // Direct setBlockType avoids TipTap setNode → clearNodes → hardBreak.
        if ($from.parent.content.size === 0) {
          const paragraph = this.editor.schema.nodes.paragraph;
          if (paragraph === undefined) return false;
          return this.editor
            .chain()
            .command(({ tr, dispatch }) => {
              if (dispatch) {
                tr.setBlockType($from.before(), $from.after(), paragraph);
              }
              return true;
            })
            .run();
        }
        const atEnd = $from.parentOffset === $from.parent.content.size;
        // Mid-block: splitBlock alone keeps dialogue when !atEnd.
        if (!atEnd) {
          return this.editor.commands.splitBlock();
        }
        // At end-of-block, split as dialogue — never splitBlock().setNode('dialogue')
        // (TipTap setNode falls back to clearNodes → RangeError on hardBreak).
        return this.editor
          .chain()
          .command(({ tr, state, dispatch }) => {
            const dialogueType = state.schema.nodes[this.name];
            if (dialogueType === undefined) return false;
            const pos = state.selection.$from.pos;
            const types = [{ type: dialogueType }];
            if (!canSplit(tr.doc, pos, 1, types)) return false;
            if (dispatch) {
              tr.split(pos, 1, types).scrollIntoView();
            }
            return true;
          })
          .run();
      },
    };
  },

  addInputRules() {
    return [
      textblockTypeInputRule({
        find: /^\u2014\s$/,
        type: this.type,
      }),
      textblockTypeInputRule({
        find: /^---\s$/,
        type: this.type,
      }),
    ];
  },
});
