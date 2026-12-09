import { requireHexabatzCoreWasm } from 'ts-shared';

import type { ListPreviewJson } from './list-preview.types';

type TextSpan = ListPreviewJson['blocks'][number]['spans'][number] & {
  code?: boolean;
  noteId?: string;
};

type MarkdownLineClass =
  | { kind: 'empty' }
  | { kind: 'chapterMarker'; title: string }
  | { kind: 'heading'; level: number; content: string }
  | { kind: 'listItem'; ordered: boolean; content: string }
  | { kind: 'blockquote'; content: string }
  | { kind: 'dialogue'; content: string }
  | { kind: 'paragraph'; content: string };

type PandocDelimitedMatch = { raw: string; text: string };

function normalizeNewlines(markdown: string): string {
  return markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function parseInlineSpans(markdown: string): TextSpan[] {
  const raw = requireHexabatzCoreWasm().parseInlineSpansJson(markdown);
  return JSON.parse(raw) as TextSpan[];
}

function classifyMarkdownLine(line: string): MarkdownLineClass {
  const raw = requireHexabatzCoreWasm().classifyMarkdownLineJson(line);
  return JSON.parse(raw) as MarkdownLineClass;
}

function matchMathBlockPrefix(src: string): PandocDelimitedMatch | null {
  const raw = requireHexabatzCoreWasm().matchMathBlockPrefixJson(src);
  if (raw.length === 0) return null;
  return JSON.parse(raw) as PandocDelimitedMatch;
}

function spansFromLineContent(content: string): TextSpan[] {
  const core = requireHexabatzCoreWasm();
  const normalized = core.canonicalizeDialoguePrefix(content);
  return parseInlineSpans(normalized.trim());
}

function pushSpan(spans: TextSpan[], span: TextSpan): void {
  if (span.text.length === 0) return;
  const last = spans[spans.length - 1];
  if (
    last !== undefined &&
    last.bold === span.bold &&
    last.italic === span.italic &&
    (last as TextSpan).code === span.code &&
    (last as TextSpan).noteId === span.noteId &&
    (last as TextSpan).noteId === undefined
  ) {
    last.text += span.text;
    return;
  }
  spans.push(span);
}

/** Inline spans for a paragraph that may contain intentional single-newline breaks. */
function spansFromMultilineContent(content: string): TextSpan[] {
  const trimmed = content.replace(/\s+$/, '');
  if (trimmed.length === 0) return [];
  const spans: TextSpan[] = [];
  for (const [index, line] of trimmed.split('\n').entries()) {
    if (index > 0) {
      pushSpan(spans, { text: '\n' });
    }
    for (const span of spansFromLineContent(line)) {
      pushSpan(spans, span);
    }
  }
  return spans;
}

function blockHasContent(spans: TextSpan[]): boolean {
  return spans.some((s) => s.text.trim().length > 0);
}

function isSpecialLine(line: string): boolean {
  const cls = classifyMarkdownLine(line);
  return (
    cls.kind === 'chapterMarker' ||
    cls.kind === 'heading' ||
    cls.kind === 'listItem' ||
    cls.kind === 'blockquote' ||
    cls.kind === 'dialogue'
  );
}

function parseBlocks(markdown: string): ListPreviewJson['blocks'] {
  const source = normalizeNewlines(markdown);
  const blocks: ListPreviewJson['blocks'] = [];
  let byteOffset = 0;

  const pushParagraph = (raw: string): void => {
    const trimmed = raw.replace(/\s+$/, '');
    if (trimmed.trim().length === 0) return;
    const spans = spansFromMultilineContent(trimmed);
    if (!blockHasContent(spans)) return;
    blocks.push({ kind: 'paragraph', spans });
  };

  while (byteOffset < source.length) {
    const rest = source.slice(byteOffset);
    const lineEndRel = rest.indexOf('\n');
    const line = lineEndRel === -1 ? rest : rest.slice(0, lineEndRel);
    let nextByte = byteOffset + (lineEndRel === -1 ? rest.length : lineEndRel);
    if (nextByte < source.length && source[nextByte] === '\n') {
      nextByte += 1;
    }

    if (line.trim().length === 0) {
      byteOffset = nextByte;
      continue;
    }

    const trimmedStart = rest.trimStart();
    const leading = rest.length - trimmedStart.length;
    const math = matchMathBlockPrefix(trimmedStart);
    if (math !== null) {
      const consumed = leading + math.raw.length;
      blocks.push({ kind: 'paragraph', spans: [{ text: math.text }] });
      byteOffset += consumed;
      while (byteOffset < source.length && source[byteOffset] === '\n') {
        byteOffset += 1;
      }
      continue;
    }

    const cls = classifyMarkdownLine(line);

    if (cls.kind === 'chapterMarker') {
      blocks.push({
        kind: 'chapterMarker',
        spans: [{ text: cls.title }],
      });
      byteOffset = nextByte;
      continue;
    }

    if (cls.kind === 'heading') {
      const spans = spansFromLineContent(cls.content);
      if (blockHasContent(spans)) {
        blocks.push({
          kind: 'heading',
          level: Math.min(Math.max(cls.level, 1), 3),
          spans,
        });
      }
      byteOffset = nextByte;
      continue;
    }

    if (cls.kind === 'listItem') {
      const spans = spansFromLineContent(cls.content);
      if (blockHasContent(spans)) {
        blocks.push({
          kind: 'listItem',
          ordered: cls.ordered,
          spans,
        });
      }
      byteOffset = nextByte;
      continue;
    }

    if (cls.kind === 'blockquote') {
      const spans = spansFromLineContent(cls.content);
      if (blockHasContent(spans)) {
        blocks.push({ kind: 'blockquote', spans });
      }
      byteOffset = nextByte;
      continue;
    }

    if (cls.kind === 'dialogue') {
      // Keep the dialogue marker in the span (thumbnail paints it as blockquote).
      const spans = spansFromLineContent(line.trimStart());
      if (blockHasContent(spans)) {
        blocks.push({ kind: 'blockquote', spans });
      }
      byteOffset = nextByte;
      continue;
    }

    // Soft-wrapped paragraph until blank / special block.
    let raw = line;
    let look = nextByte;
    while (look < source.length) {
      const lookRest = source.slice(look);
      const endRel = lookRest.indexOf('\n');
      const next = endRel === -1 ? lookRest : lookRest.slice(0, endRel);
      if (next.trim().length === 0) break;
      if (isSpecialLine(next)) break;
      raw += `\n${next}`;
      look += endRel === -1 ? lookRest.length : endRel;
      if (look < source.length && source[look] === '\n') {
        look += 1;
      }
    }
    while (look < source.length && source[look] === '\n') {
      look += 1;
    }
    pushParagraph(raw);
    byteOffset = look;
  }

  return blocks;
}

/**
 * Clip markdown to the first page (UTF-16) and parse enriched preview blocks.
 * `firstPageEndUtf16` must come from `paginateDocument` breaks — never re-measure here.
 */
export function buildListPreviewBlocks(
  firstPageEndUtf16: number,
  markdown: string,
): ListPreviewJson {
  const core = requireHexabatzCoreWasm();
  const total = core.utf16Len(markdown);
  const end = Math.min(Math.max(firstPageEndUtf16, 0), total);
  const clipped = end === 0 ? '' : markdown.slice(0, end);
  return { blocks: parseBlocks(clipped) };
}
