import { MarkdownManager } from '@tiptap/markdown';
import { createDocumentEditorExtensions } from './documentEditorExtensions';

let sharedManager: MarkdownManager | null = null;

function getManager(): MarkdownManager {
  if (!sharedManager) {
    sharedManager = new MarkdownManager({
      extensions: createDocumentEditorExtensions(),
    });
  }
  return sharedManager;
}

/**
 * TipTap serializes italic as `*…*`. Authors and fixtures may use `_…_`.
 * Both are CommonMark emphasis; canonicalize before comparing.
 */
function canonicalizeItalicMarkers(markdown: string): string {
  return markdown.replace(/(^|[\s([{'">])_([^_\n]+?)_(?=[\s.,;:!?*)\]}'"]|$)/gm, '$1*$2*');
}

/** Normalize for subset equality checks (trim ends; collapse trailing spaces). */
export function normalizeMarkdownForCompare(markdown: string): string {
  return canonicalizeItalicMarkers(markdown)
    .replace(/[ \t]+$/gm, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

/**
 * Parse markdown → TipTap JSON → serialize (no DOM).
 * Includes ChapterMarker and note: links so subset fixtures round-trip.
 */
export function roundTripMarkdown(markdown: string): string {
  const manager = getManager();
  const json = manager.parse(markdown);
  return manager.serialize(json);
}

export function parseMarkdownJson(markdown: string) {
  return getManager().parse(markdown);
}

/**
 * Asserts canonical equality after a TipTap markdown round-trip.
 * Covers the shared V1 subset (chapter/note markers) and the Pandoc-like pack
 * (sup/sub/strike, spans, math, citations) via core WASM wire helpers.
 */
export function assertRoundTrip(markdown: string): void {
  const actual = roundTripMarkdown(markdown);
  const expectedNorm = normalizeMarkdownForCompare(markdown);
  const actualNorm = normalizeMarkdownForCompare(actual);
  if (expectedNorm !== actualNorm) {
    throw new Error(
      [
        'Markdown round-trip mismatch',
        '--- expected ---',
        expectedNorm,
        '--- actual ---',
        actualNorm,
      ].join('\n'),
    );
  }
}
