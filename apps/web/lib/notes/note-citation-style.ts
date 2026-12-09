import { findNoteLinks, requireHexabatzCoreWasm, type NoteLinkMatch } from 'ts-shared';

export type { NoteLinkMatch };

/** Display wrapper for inline note citations in visual/WYSIWYG mode. */
export type NoteCitationStyle = 'brackets' | 'parentheses';

export const DEFAULT_NOTE_CITATION_STYLE: NoteCitationStyle = 'brackets';

export { findNoteLinks };

/** Replace each note link; `replacer` receives the resolved match. */
export function replaceNoteLinks(
  markdown: string,
  replacer: (match: NoteLinkMatch) => string,
): string {
  const matches = findNoteLinks(markdown);
  if (matches.length === 0) return markdown;
  let out = '';
  let last = 0;
  for (const m of matches) {
    out += markdown.slice(last, m.start);
    out += replacer(m);
    last = m.end;
  }
  out += markdown.slice(last);
  return out;
}

/** Unescape markdown link-label escapes (`\[` → `[`, etc.). */
export function unescapeNoteLinkLabel(label: string): string {
  return label.replace(/\\([\\`\[\]()])/g, '$1');
}

/** Strip optional `[`/`]`/`(`/`)` wrappers from a note link label. */
export function stripNoteLinkLabelWrapper(label: string): string {
  let trimmed = unescapeNoteLinkLabel(label).trim();
  while (trimmed.length >= 2 && /^[\[(]/.test(trimmed) && /[\])]$/.test(trimmed)) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/** Parse a note link label to its 1-based display number, or null when invalid. */
export function parseNoteLinkLabel(label: string): number | null {
  const stripped = stripNoteLinkLabelWrapper(label);
  if (!/^\d+$/.test(stripped)) return null;
  const n = Number(stripped);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Format a citation for visual display (includes wrapper characters). */
export function formatNoteCitationDisplay(
  displayNumber: number,
  style: NoteCitationStyle = DEFAULT_NOTE_CITATION_STYLE,
): string {
  if (style === 'parentheses') return `(${displayNumber})`;
  return `[${displayNumber}]`;
}

/**
 * Canonical wire-format label: bare number only (`1`, not `[1]` or `(1)`).
 * Used when inserting note links and for markdown persistence.
 */
export function wireNoteLinkLabel(displayNumber: number): string {
  return String(displayNumber);
}

/**
 * Ephemeral editor markdown with wrappers embedded in the link label
 * (`[[1]](note:id)` / `[(1)](note:id)`). Prefer CSS wrappers for TipTap;
 * always run {@link normalizeNoteLinkLabels} before persistence.
 */
export function applyVisualNoteLinkLabels(
  markdown: string,
  style: NoteCitationStyle = DEFAULT_NOTE_CITATION_STYLE,
): string {
  return replaceNoteLinks(markdown, ({ full, label, noteId }) => {
    const displayNumber = parseNoteLinkLabel(label);
    if (displayNumber === null) return full;
    const visualLabel = formatNoteCitationDisplay(displayNumber, style);
    return `[${visualLabel}](note:${noteId})`;
  });
}

/**
 * Normalize note link labels to bare numbers for markdown persistence.
 * Strips decorative wrappers and TipTap escapes (`[[1]]`, `[(1)]`, `[\[1\]]`).
 * SoT: hexabatz-core WASM (no TypeScript algo fallback).
 */
export function normalizeNoteLinkLabels(markdown: string): string {
  return requireHexabatzCoreWasm().normalizeNoteLinkLabels(markdown);
}

/**
 * Mobile visual mode transform (TS mirror of iOS `applyMobileVisualLabels`):
 * parentheses style uses `[(1)](note:id)` with outer markdown brackets hidden
 * by the highlighter; brackets style keeps `[1](note:id)`.
 * Not used by web TipTap (CSS wrappers); kept for parity / reference.
 */
export function applyMobileVisualNoteLinkLabels(
  markdown: string,
  style: NoteCitationStyle = DEFAULT_NOTE_CITATION_STYLE,
): string {
  if (style === 'brackets') return markdown;
  return replaceNoteLinks(markdown, ({ full, label, noteId }) => {
    const displayNumber = parseNoteLinkLabel(label);
    if (displayNumber === null) return full;
    const visualLabel = formatNoteCitationDisplay(displayNumber, 'parentheses');
    return `[${visualLabel}](note:${noteId})`;
  });
}
