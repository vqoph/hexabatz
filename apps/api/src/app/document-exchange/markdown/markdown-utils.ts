import { findNoteLinks, requireHexabatzCoreWasm, type NoteLinkMatch } from 'ts-shared';

export type { NoteLinkMatch };
export { findNoteLinks };

/** Escape a chapter title for the `title="…"` attribute (trim + `"` → `'`). */
export function escapeChapterMarkerTitle(title: string): string {
  return requireHexabatzCoreWasm().escapeChapterMarkerTitle(title);
}

/** Emit a canonical chapter marker HTML comment line. */
export function formatChapterMarker(title: string): string {
  return requireHexabatzCoreWasm().chapterMarker(title);
}

/** Parse chapter title from a full marker line, or `null` when not a marker. */
export function parseChapterMarkerTitle(line: string): string | null {
  return requireHexabatzCoreWasm().chapterTitleFromLine(line) ?? null;
}

/** Build an inline note citation `[displayNumber](note:id)`. */
export function formatNoteLink(noteId: string, displayNumber: number): string {
  return requireHexabatzCoreWasm().insertNoteLink(noteId, displayNumber);
}

/** Normalize newlines to `\n` and ensure a single trailing newline when non-empty. */
export function normalizeBodyNewlines(body: string): string {
  const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (normalized.length === 0) return '';
  return normalized.endsWith('\n') ? normalized : `${normalized}\n`;
}
