/**
 * CSL-JSON bibliography sidecar (distinct from notes.json).
 * On-disk shape for `biblio.json` is a bare CSL-JSON item array (Pandoc citeproc).
 * Fixture samples use sibling `*.biblio.json` with the same array shape.
 */

/** CSL name particle (author, editor, …). */
export interface CslName {
  family?: string;
  given?: string;
  literal?: string;
  'dropping-particle'?: string;
  'non-dropping-particle'?: string;
  suffix?: string;
}

/** CSL date (`issued`, `accessed`, …). */
export interface CslDate {
  'date-parts'?: number[][];
  season?: number | string;
  circa?: boolean;
  literal?: string;
  raw?: string;
}

/**
 * One CSL-JSON bibliographic item. `id` is the cite key referenced by `[@id]` in the body.
 * Additional CSL fields may appear; consumers should treat unknown keys as opaque.
 */
export interface CslItem {
  id: string;
  type?: string;
  title?: string;
  author?: CslName[];
  editor?: CslName[];
  translator?: CslName[];
  issued?: CslDate;
  accessed?: CslDate;
  'container-title'?: string;
  'collection-title'?: string;
  volume?: string | number;
  issue?: string | number;
  page?: string;
  publisher?: string;
  'publisher-place'?: string;
  DOI?: string;
  URL?: string;
  ISBN?: string;
  ISSN?: string;
  language?: string;
  note?: string;
  abstract?: string;
  /** Extra CSL variables not listed above (forward-compatible). */
  [key: string]: unknown;
}

/** Document bibliography sidecar payload (= on-disk `biblio.json` contents). */
export type DocumentBibliography = CslItem[];

export const EMPTY_BIBLIOGRAPHY: DocumentBibliography = [];

export function isCslItem(value: unknown): value is CslItem {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const id = (value as { id?: unknown }).id;
  return typeof id === 'string' && id.length > 0;
}

/** Coerce unknown JSON into a bibliography array (invalid items dropped). */
export function normalizeBibliography(raw: unknown): DocumentBibliography {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(isCslItem);
}
