import type { DocumentConflictResponseDto } from '@/store/api/generated';
import type { CodexFile, DocumentNoteRecord } from 'ts-shared';

/** Minimal WASM surface used when normalizing a body before PUT. */
export interface BodyPrepareCore {
  normalizeCanonicalMarkdown: (markdown: string) => string;
  normalizeNoteLinkLabels: (markdown: string) => string;
  renumberNoteLinks: (markdown: string, notes: DocumentNoteRecord[]) => string;
}

/**
 * Drop notes that the current documentType forbids.
 * - no notes → []
 * - notes allowed → keep only ids cited in the body via `](note:id)`
 */
export function notesCompatibleWithCapabilities(
  notes: DocumentNoteRecord[],
  body: string,
  capabilities: { canHaveNotes: boolean },
): DocumentNoteRecord[] {
  if (!capabilities.canHaveNotes) return [];
  const linkedIds = new Set(
    Array.from(body.matchAll(/\]\(note:([a-zA-Z0-9_-]+)\)/g)).map((match) => match[1]),
  );
  return notes.filter((note) => linkedIds.has(note.id));
}

export function isConflictError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status: unknown }).status === 409
  );
}

export function conflictPayloadFromError(err: unknown): DocumentConflictResponseDto | null {
  if (!isConflictError(err)) return null;
  const data = (err as { data?: unknown }).data;
  if (
    data &&
    typeof data === 'object' &&
    'serverRevision' in data &&
    typeof (data as DocumentConflictResponseDto).serverRevision === 'number'
  ) {
    return data as DocumentConflictResponseDto;
  }
  return null;
}

export function notesEqual(a: DocumentNoteRecord[], b: DocumentNoteRecord[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function codexEqual(a: CodexFile, b: CodexFile): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function isBodyUnchangedSinceLastSave(
  body: string,
  notes: DocumentNoteRecord[],
  lastSavedBody: string,
  lastSavedNotes: DocumentNoteRecord[],
): boolean {
  return body === lastSavedBody && notesEqual(notes, lastSavedNotes);
}

export function isEditorPayloadUnchangedSinceLastSave(
  body: string,
  notes: DocumentNoteRecord[],
  codex: CodexFile,
  lastSavedBody: string,
  lastSavedNotes: DocumentNoteRecord[],
  lastSavedCodex: CodexFile,
): boolean {
  return (
    body === lastSavedBody && notesEqual(notes, lastSavedNotes) && codexEqual(codex, lastSavedCodex)
  );
}

export function shouldSkipFocusedContentRebind(options: {
  mode: 'visual' | 'source' | undefined;
  isVisualFocused: boolean;
  isSourceFocused: boolean;
}): boolean {
  return (options.mode === 'visual' && options.isVisualFocused) || options.isSourceFocused;
}

/**
 * Canonicalize markdown + renumber note links for a body PUT.
 * Does not mutate editor state — callers decide whether to rebind.
 */
export function prepareBodyForSave(
  contentToSave: string,
  notes: DocumentNoteRecord[],
  core: BodyPrepareCore,
): string {
  let wireBody = core.normalizeCanonicalMarkdown(contentToSave);
  wireBody = core.normalizeNoteLinkLabels(wireBody);
  return core.renumberNoteLinks(wireBody, notes);
}

/**
 * After a 409: adopt serverRevision and retry only if local payload still differs
 * from last successful save. `noop` = revision updated, nothing left to send;
 * `stale` = conflict without a usable serverRevision.
 */
export type ConflictSaveDecision = 'retry' | 'noop' | 'stale';

export function decideConflictRetry(options: {
  serverRevision: number | null | undefined;
  localUnchangedSinceLastSave: boolean;
}): ConflictSaveDecision {
  if (options.serverRevision === null || options.serverRevision === undefined) return 'stale';
  if (options.localUnchangedSinceLastSave) return 'noop';
  return 'retry';
}

export function decideConflictSaveRetry(options: {
  serverRevision: number | null | undefined;
  renumberedBody: string;
  notes: DocumentNoteRecord[];
  lastSavedBody: string;
  lastSavedNotes: DocumentNoteRecord[];
}): ConflictSaveDecision {
  return decideConflictRetry({
    serverRevision: options.serverRevision,
    localUnchangedSinceLastSave: isBodyUnchangedSinceLastSave(
      options.renumberedBody,
      options.notes,
      options.lastSavedBody,
      options.lastSavedNotes,
    ),
  });
}

export function decideConflictCodexSaveRetry(options: {
  serverRevision: number | null | undefined;
  codex: CodexFile;
  lastSavedCodex: CodexFile;
}): ConflictSaveDecision {
  return decideConflictRetry({
    serverRevision: options.serverRevision,
    localUnchangedSinceLastSave: codexEqual(options.codex, options.lastSavedCodex),
  });
}
