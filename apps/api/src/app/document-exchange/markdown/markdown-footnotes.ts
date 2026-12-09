import { randomUUID } from 'crypto';
import type { ExchangeDocument, ExchangeNote } from '../exchange-document';
import { fromExchange, toExchange } from './mt-markdown';
import { findNoteLinks, formatNoteLink, normalizeBodyNewlines } from './markdown-utils';

export type FootnotesImportOptions = {
  /** Factory for new note UUIDs on import (defaults to `crypto.randomUUID`). */
  createNoteId?: () => string;
  /** Fixed timestamp for imported notes (defaults to now ISO). */
  now?: () => string;
};

export type FootnotesImportResult = {
  document: ExchangeDocument;
  /**
   * Footnote label → newly assigned note UUID.
   *
   * Import always remaps note ids: GFM labels (`1`, `harbor`, …) become fresh
   * UUIDs so imported documents never collide with existing `notes.json` ids.
   */
  idRemap: ReadonlyMap<string, string>;
};

/**
 * Serialize IR to Markdown with GFM/Pandoc footnotes (`[^n]` + definitions).
 *
 * - Chapter markers stay as HTML comments.
 * - Cited notes become `[^1]`, `[^2]`, … in first-citation order.
 * - Notes without a body citation are omitted from export.
 */
export function toFootnotesMarkdown(doc: ExchangeDocument): string {
  const { body, notes } = fromExchange(doc);
  const links = findNoteLinks(body);
  const citedOrder: string[] = [];
  const seen = new Set<string>();
  for (const link of links) {
    if (seen.has(link.noteId)) continue;
    seen.add(link.noteId);
    citedOrder.push(link.noteId);
  }

  const notesById = new Map(notes.map((n) => [n.id, n]));
  const labelByNoteId = new Map<string, string>();
  citedOrder.forEach((id, index) => {
    labelByNoteId.set(id, String(index + 1));
  });

  // Replace note links from end to start so offsets stay valid.
  const sortedLinks = [...links].sort((a, b) => b.start - a.start);
  let bodyOut = body;
  for (const link of sortedLinks) {
    const label = labelByNoteId.get(link.noteId);
    if (!label) continue;
    bodyOut = `${bodyOut.slice(0, link.start)}[^${label}]${bodyOut.slice(link.end)}`;
  }

  const definitions: string[] = [];
  for (const id of citedOrder) {
    const note = notesById.get(id);
    if (!note) continue;
    definitions.push(formatFootnoteDefinition(labelByNoteId.get(id)!, note.body));
  }

  const trimmedBody = bodyOut.replace(/\n+$/, '');
  if (definitions.length === 0) {
    return normalizeBodyNewlines(trimmedBody);
  }
  return normalizeBodyNewlines(`${trimmedBody}\n\n${definitions.join('\n\n')}`);
}

/**
 * Parse Markdown with GFM footnotes into the exchange IR.
 *
 * Note ids are always freshly generated (see {@link FootnotesImportResult.idRemap}).
 * Footnote definitions without any `[^label]` citation are ignored.
 */
export function fromFootnotesMarkdown(
  markdown: string,
  options: FootnotesImportOptions = {},
): FootnotesImportResult {
  const createNoteId = options.createNoteId ?? randomUUID;
  const now = options.now ?? (() => new Date().toISOString());

  const normalized = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const { bodyMarkdown, definitions } = splitBodyAndDefinitions(normalized);

  // Collect citation order in the body (first occurrence wins for display #).
  const citationLabels: string[] = [];
  const citedSet = new Set<string>();
  const citationRe = /\[\^([^\]]+)\]/g;
  let citeMatch: RegExpExecArray | null;
  while ((citeMatch = citationRe.exec(bodyMarkdown)) !== null) {
    const label = citeMatch[1] ?? '';
    if (!definitions.has(label)) continue;
    if (citedSet.has(label)) continue;
    citedSet.add(label);
    citationLabels.push(label);
  }

  const idRemap = new Map<string, string>();
  const notes: ExchangeNote[] = [];
  const timestamp = now();

  for (const label of citationLabels) {
    const id = createNoteId();
    idRemap.set(label, id);
    notes.push({
      id,
      body: definitions.get(label) ?? '',
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }

  const displayByLabel = new Map<string, number>();
  citationLabels.forEach((label, index) => {
    displayByLabel.set(label, index + 1);
  });

  // Replace citations from end to start.
  const citationMatches: { start: number; end: number; label: string }[] = [];
  const citeScan = /\[\^([^\]]+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = citeScan.exec(bodyMarkdown)) !== null) {
    const label = m[1] ?? '';
    if (!idRemap.has(label)) continue;
    citationMatches.push({ start: m.index, end: m.index + m[0].length, label });
  }

  let bodyWithNotes = bodyMarkdown;
  for (const cite of [...citationMatches].sort((a, b) => b.start - a.start)) {
    const noteId = idRemap.get(cite.label)!;
    const display = displayByLabel.get(cite.label) ?? 1;
    const replacement = formatNoteLink(noteId, display);
    bodyWithNotes = `${bodyWithNotes.slice(0, cite.start)}${replacement}${bodyWithNotes.slice(cite.end)}`;
  }

  // Re-split chapters from the MT body so IR chapters match toExchange.
  const provisional = toExchange({ body: normalizeBodyNewlines(bodyWithNotes), notes });
  return {
    document: {
      meta: {},
      chapters: provisional.chapters,
      notes,
    },
    idRemap,
  };
}

function formatFootnoteDefinition(label: string, body: string): string {
  const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n$/, '');
  if (!normalized.includes('\n')) {
    return `[^${label}]: ${normalized}`;
  }
  const [first, ...rest] = normalized.split('\n');
  const continued = rest.map((line) => (line.length === 0 ? '' : `    ${line}`)).join('\n');
  return `[^${label}]: ${first}\n${continued}`;
}

/**
 * Split trailing footnote definition blocks from the document body.
 *
 * Definitions are lines matching `[^label]:` at the start of a line, with
 * optional indented continuation lines. Leading chapter markers and prose stay
 * in the body.
 */
function splitBodyAndDefinitions(markdown: string): {
  bodyMarkdown: string;
  definitions: Map<string, string>;
} {
  const lines = markdown.split('\n');
  // Find the first footnote definition that begins a trailing defs region.
  // We scan from the end: a trailing region is one or more defs separated only
  // by blank lines.
  const defLineRe = /^\[\^([^\]]+)\]:\s?(.*)$/;

  let regionStart = lines.length;
  let i = lines.length - 1;
  // Skip trailing blanks
  while (i >= 0 && lines[i]?.trim() === '') i -= 1;

  while (i >= 0) {
    const line = lines[i] ?? '';
    if (defLineRe.test(line)) {
      regionStart = i;
      i -= 1;
      // Skip blank lines between defs
      while (i >= 0 && lines[i]?.trim() === '') {
        regionStart = i;
        i -= 1;
      }
      continue;
    }
    // Indented continuation of a footnote — keep walking up within the region
    if (regionStart < lines.length && /^(?: {4}|\t)/.test(line)) {
      regionStart = i;
      i -= 1;
      continue;
    }
    break;
  }

  // Walk forward from regionStart to confirm we only have defs + blanks +
  // continuations; otherwise treat as no trailing defs.
  const definitions = new Map<string, string>();
  if (regionStart >= lines.length) {
    return { bodyMarkdown: markdown.replace(/\n$/, ''), definitions };
  }

  let bodyEnd = regionStart;
  while (bodyEnd > 0 && lines[bodyEnd - 1]?.trim() === '') {
    bodyEnd -= 1;
  }

  let idx = regionStart;
  while (idx < lines.length) {
    const line = lines[idx] ?? '';
    if (line.trim() === '') {
      idx += 1;
      continue;
    }
    const match = defLineRe.exec(line);
    if (!match) {
      // Not a clean trailing region — abort and keep everything in the body.
      return { bodyMarkdown: markdown.replace(/\n$/, ''), definitions: new Map() };
    }
    const label = match[1] ?? '';
    const firstLine = match[2] ?? '';
    idx += 1;
    const bodyLines = [firstLine];
    while (idx < lines.length) {
      const cont = lines[idx] ?? '';
      if (cont.trim() === '') {
        // Blank line: include if next line is indented continuation
        const next = lines[idx + 1] ?? '';
        if (/^(?: {4}|\t)/.test(next)) {
          bodyLines.push('');
          idx += 1;
          continue;
        }
        break;
      }
      if (/^(?: {4}|\t)/.test(cont)) {
        bodyLines.push(cont.replace(/^(?: {4}|\t)/, ''));
        idx += 1;
        continue;
      }
      break;
    }
    definitions.set(label, bodyLines.join('\n').replace(/\n$/, ''));
  }

  const bodyMarkdown = lines.slice(0, bodyEnd).join('\n');
  return { bodyMarkdown, definitions };
}
