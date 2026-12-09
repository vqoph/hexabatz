import Strike from '@tiptap/extension-strike';
import { emitStrikethrough, matchStrikethroughPrefix, pandocInlineStart } from 'ts-shared';

/**
 * Strike mark that serializes/parses through core Pandoc helpers.
 * Custom tokenizer claims `~~…~~` so marked's greedy single-`~` del does not
 * steal subscripts after our subscript tokenizer runs.
 */
export const PandocStrike = Strike.extend({
  markdownTokenizer: {
    name: 'del',
    level: 'inline' as const,
    start(src: string) {
      return pandocInlineStart(src, 'strikethrough');
    },
    tokenize(src: string, _tokens, lexer) {
      const match = matchStrikethroughPrefix(src);
      if (!match) return undefined;
      return {
        type: 'del',
        raw: match.raw,
        text: match.text,
        tokens: lexer.inlineTokens(match.text),
      };
    },
  },

  renderMarkdown: (node, helpers) => {
    return emitStrikethrough(helpers.renderChildren(node));
  },
});
