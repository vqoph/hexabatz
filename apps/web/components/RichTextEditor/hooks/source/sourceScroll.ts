import type { SourceEditorHandle } from './sourceEditorHandle';

/**
 * Clamp a UTF-16 code unit offset to `[0, text.length]`.
 *
 * Core find offsets and JavaScript string indices share the same UTF-16 code
 * unit space (`String.length`, CM6 doc positions), so no conversion is needed.
 * Match boundaries from WASM are character-aligned (never mid-surrogate).
 */
export function clampUtf16Index(text: string, utf16Index: number): number {
  if (utf16Index <= 0) return 0;
  if (utf16Index >= text.length) return text.length;
  return utf16Index;
}

/**
 * UTF-16 offset at the start of a 1-based hard line (`\n`-separated).
 */
export function offsetAtHardLineStart(text: string, line1Based: number): number {
  if (line1Based <= 1) return 0;
  let line = 1;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10 /* \n */) {
      line += 1;
      if (line === line1Based) return i + 1;
    }
  }
  return text.length;
}

/**
 * Outline / sidebar navigation: focus the source editor, place the caret at the
 * start of `line` (1-based), and scroll that line into view near the top.
 */
export function scrollSourceHandleToLine(handle: SourceEditorHandle, line: number): void {
  const pos = offsetAtHardLineStart(handle.value, line);

  handle.focus();
  handle.setSelectionRange(pos, pos);
  handle.scrollToIndex(pos, { block: 'start' });
}
