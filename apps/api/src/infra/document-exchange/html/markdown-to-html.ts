import he from 'he';
import { requireHexabatzCoreWasm } from 'ts-shared';

type InlineSpan = {
  text: string;
  bold?: boolean;
  italic?: boolean;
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

function escapeHtml(text: string): string {
  return he.encode(text, { useNamedReferences: true });
}

function parseInlineSpans(markdown: string): InlineSpan[] {
  const raw = requireHexabatzCoreWasm().parseInlineSpansJson(markdown);
  return JSON.parse(raw) as InlineSpan[];
}

function classifyMarkdownLine(line: string): MarkdownLineClass {
  const raw = requireHexabatzCoreWasm().classifyMarkdownLineJson(line);
  return JSON.parse(raw) as MarkdownLineClass;
}

/** True when core marks the line as dialogue (`—` / `---`, not `----`). */
function isDialogueLine(line: string): boolean {
  return requireHexabatzCoreWasm().isDialogueLine(line);
}

/**
 * Render a limited editorial Markdown subset to HTML inlines.
 *
 * Supports: note links `[N](note:id)`, `**bold**`, `*italic*` / `_italic_`,
 * `` `code` ``, and plain text. Unknown constructs are escaped as text.
 * Parse SoT is core WASM (`parseInlineSpansJson`); HTML emit stays here.
 */
export function renderInlineMarkdown(
  markdown: string,
  options: {
    numberById: ReadonlyMap<string, number>;
    /** Build the HTML for a footnote reference (number is 1-based). */
    renderNoteRef: (noteId: string, number: number) => string;
  },
): string {
  return renderSpans(parseInlineSpans(markdown), options);
}

function renderSpans(spans: InlineSpan[], options: InlineRenderOptions): string {
  return spans
    .map((span) => {
      if (span.noteId !== undefined) {
        const number = options.numberById.get(span.noteId);
        if (number === undefined) {
          return escapeHtml(`[${span.text}](note:${span.noteId})`);
        }
        return options.renderNoteRef(span.noteId, number);
      }
      const html = escapeHtml(span.text);
      if (span.code) return `<code>${html}</code>`;
      if (span.bold && span.italic) return `<strong><em>${html}</em></strong>`;
      if (span.bold) return `<strong>${html}</strong>`;
      if (span.italic) return `<em>${html}</em>`;
      return html;
    })
    .join('');
}

/**
 * True when a block is a single dialogue paragraph (not a list of dialogues).
 * The em dash is painted via CSS `::before`, not emitted in the text.
 */
export function isDialogueParagraph(block: string): boolean {
  const lines = block.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length !== 1) return false;
  return isDialogueLine(lines[0]!);
}

/** True when every non-empty line in the block is a dialogue line. */
export function isDialogueOnlyBlock(block: string): boolean {
  const lines = block.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length === 0) return false;
  return lines.every((line) => isDialogueLine(line.trim()));
}

/** Strip the leading dialogue marker; body may be empty. */
export function stripDialogueMarker(block: string): string {
  const line = block.split('\n').find((entry) => entry.trim().length > 0) ?? block;
  const trimmed = line.trim();
  if (!isDialogueLine(trimmed)) return trimmed;
  return requireHexabatzCoreWasm().stripDialoguePrefix(trimmed);
}

type InlineRenderOptions = {
  numberById: ReadonlyMap<string, number>;
  renderNoteRef: (noteId: string, number: number) => string;
};

function renderDialogueHtml(body: string, options: InlineRenderOptions): string {
  const inner = body.length > 0 ? renderInlineMarkdown(body.replace(/\n/g, ' '), options) : '';
  return `<p class="document-dialogue" data-dialogue="" data-testid="document-dialogue">${inner}</p>`;
}

function renderProseParagraph(lines: string[], options: InlineRenderOptions): string {
  const text = lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(' ');
  if (text.length === 0) return '';
  return `<p>${renderInlineMarkdown(text, options)}</p>`;
}

/**
 * Split mid-string dialogue turns that were merged into one prose line
 * (`End. — Dial1 — Dial2`). SoT is core WASM `splitDialogueTurns`.
 */
export function splitLineOnDialogueTurns(line: string): string[] {
  return requireHexabatzCoreWasm().splitDialogueTurns(line);
}

/**
 * Split a blank-line markdown block into prose `<p>` and dialogue blocks.
 *
 * TipTap keeps hard-broken `—` lines inside a single paragraph when they share
 * a blank-line block with prose (`End.\n— Dial`). PDF must not join those
 * newlines into spaces — each line starting with `—` / `---` becomes its own
 * `p.document-dialogue`, matching pages-mode visual line breaks.
 * Also splits when several turns were merged mid-paragraph without newlines.
 */
function renderProseAndDialogueLines(block: string, options: InlineRenderOptions): string[] {
  const parts: string[] = [];
  let proseLines: string[] = [];

  const flushProse = (): void => {
    const html = renderProseParagraph(proseLines, options);
    if (html.length > 0) parts.push(html);
    proseLines = [];
  };

  for (const rawLine of block.split('\n')) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    for (const segment of splitLineOnDialogueTurns(line)) {
      if (isDialogueLine(segment)) {
        flushProse();
        parts.push(renderDialogueHtml(stripDialogueMarker(segment), options));
      } else {
        proseLines.push(segment);
      }
    }
  }
  flushProse();
  return parts;
}

function isEmptyOrKind(line: string, predicate: (cls: MarkdownLineClass) => boolean): boolean {
  if (line.trim().length === 0) return true;
  return predicate(classifyMarkdownLine(line));
}

/**
 * Render chapter/note body Markdown blocks to HTML.
 *
 * Block types: ATX headings (#–###), paragraphs, dialogue (`— text`),
 * unordered/ordered lists, blockquotes. Blank lines separate blocks.
 * Within a block, each line starting with `—` / `---` is its own dialogue.
 * Line/block classification SoT is core WASM; HTML emit stays here.
 */
export function renderMarkdownBlocks(
  markdown: string,
  options: {
    numberById: ReadonlyMap<string, number>;
    renderNoteRef: (noteId: string, number: number) => string;
    /** Optional id factory for ATX headings (PDF TOC / outline anchors). */
    nextHeadingId?: () => string;
  },
): string {
  const core = requireHexabatzCoreWasm();
  const normalized = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (normalized.length === 0) return '';

  const blocks = normalized.split(/\n{2,}/);
  const htmlParts: string[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();
    if (block.length === 0) continue;

    const lines = block.split('\n');
    const firstClass = classifyMarkdownLine(lines[0] ?? '');
    if (firstClass.kind === 'heading') {
      const level = Math.min(Math.max(firstClass.level, 1), 3);
      const headingMarkdown = [core.stripHeadingPrefix(lines[0]!), ...lines.slice(1)]
        .join('\n')
        .replace(/\n/g, ' ')
        .trim();
      const inner = renderInlineMarkdown(headingMarkdown, options);
      const id = options.nextHeadingId?.();
      const idAttr = id ? ` id="${id}"` : '';
      htmlParts.push(`<h${level}${idAttr}>${inner}</h${level}>`);
      continue;
    }

    if (
      lines.every((line) => isEmptyOrKind(line, (cls) => cls.kind === 'listItem' && !cls.ordered))
    ) {
      const items = lines
        .filter((line) => line.trim().length > 0)
        .map((line) => {
          const item = core.stripListBulletPrefix(line);
          return `<li>${renderInlineMarkdown(item, options)}</li>`;
        });
      htmlParts.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    if (
      lines.every((line) => isEmptyOrKind(line, (cls) => cls.kind === 'listItem' && cls.ordered))
    ) {
      const items = lines
        .filter((line) => line.trim().length > 0)
        .map((line) => {
          const item = core.stripListOrderedPrefix(line);
          return `<li>${renderInlineMarkdown(item, options)}</li>`;
        });
      htmlParts.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    if (lines.every((line) => isEmptyOrKind(line, (cls) => cls.kind === 'blockquote'))) {
      const inner = lines
        .map((line) => core.stripBlockquotePrefix(line))
        .join('\n')
        .trim();
      htmlParts.push(
        `<blockquote><p>${renderInlineMarkdown(inner.replace(/\n/g, ' '), options)}</p></blockquote>`,
      );
      continue;
    }

    // Prose + dialogue lines (and dialogue-only runs) — em dash is CSS ::before.
    htmlParts.push(...renderProseAndDialogueLines(block, options));
  }

  return htmlParts.join('\n');
}
