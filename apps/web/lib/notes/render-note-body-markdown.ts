/**
 * Render the note-body markdown subset to HTML.
 *
 * Supports: `**bold**`, `*italic*` / `_italic_`, unordered (`-` / `*`) and
 * ordered (`1.`) lists, paragraphs. Unknown constructs are escaped as text.
 * Note links and headings are intentionally out of scope for note bodies.
 * Parse SoT is core WASM (`parseInlineSpansJson` / line classify); HTML emit stays here.
 */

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
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseInlineSpans(markdown: string): InlineSpan[] {
  const raw = requireHexabatzCoreWasm().parseInlineSpansJson(markdown);
  return JSON.parse(raw) as InlineSpan[];
}

function classifyMarkdownLine(line: string): MarkdownLineClass {
  const raw = requireHexabatzCoreWasm().classifyMarkdownLineJson(line);
  return JSON.parse(raw) as MarkdownLineClass;
}

function renderSpans(spans: InlineSpan[]): string {
  return spans
    .map((span) => {
      // Note links are out of scope for note bodies — emit label text only.
      const html = escapeHtml(span.text);
      if (span.code) return `<code>${html}</code>`;
      if (span.bold && span.italic) return `<strong><em>${html}</em></strong>`;
      if (span.bold) return `<strong>${html}</strong>`;
      if (span.italic) return `<em>${html}</em>`;
      return html;
    })
    .join('');
}

function renderInline(markdown: string): string {
  return renderSpans(parseInlineSpans(markdown));
}

function isEmptyOrKind(line: string, predicate: (cls: MarkdownLineClass) => boolean): boolean {
  if (line.trim().length === 0) return true;
  return predicate(classifyMarkdownLine(line));
}

/**
 * Convert note body markdown to an HTML fragment safe for `innerHTML`.
 */
export function renderNoteBodyToHtml(markdown: string): string {
  const core = requireHexabatzCoreWasm();
  const normalized = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (normalized.length === 0) return '';

  const blocks = normalized.split(/\n{2,}/);
  const htmlParts: string[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();
    if (block.length === 0) continue;

    const lines = block.split('\n');
    if (
      lines.every((line) => isEmptyOrKind(line, (cls) => cls.kind === 'listItem' && !cls.ordered))
    ) {
      const items = lines
        .filter((line) => line.trim().length > 0)
        .map((line) => {
          const item = core.stripListBulletPrefix(line);
          return `<li>${renderInline(item)}</li>`;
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
          return `<li>${renderInline(item)}</li>`;
        });
      htmlParts.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    htmlParts.push(`<p>${renderInline(block.replace(/\n/g, ' '))}</p>`);
  }

  return htmlParts.join('');
}
