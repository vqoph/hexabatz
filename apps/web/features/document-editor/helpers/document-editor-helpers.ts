import type { DocumentLockedResponseDto, DocumentResponseDto } from '@/store/api/generated';
import { resolveDocumentTypography } from '@/lib/document-metadata/document-typography';
import type { DocumentMetadata } from '@/lib/document-editor/public-types';
import {
  canDocumentHaveCodex,
  canDocumentHaveNotes,
  EMPTY_CODEX_FILE,
  type CodexFile,
  normalizeDocumentEditorAddons,
  type DocumentNoteRecord,
  type DocumentPageLayout,
  type DocumentType,
} from 'ts-shared';
import { codexFromDto } from '@/lib/codex/codex-mappers';
import type { DocumentCodexDto } from '@/store/api/generated';
import { pageLayoutFromApi } from '@/lib/document-editor/page-layout-from-api';
import { notesCompatibleWithCapabilities } from './document-save-utils';

export function notesForDocumentType(
  documentType: DocumentType,
  notes: DocumentNoteRecord[],
  body: string,
): DocumentNoteRecord[] {
  return notesCompatibleWithCapabilities(notes, body, {
    canHaveNotes: canDocumentHaveNotes(documentType),
  });
}

export function codexForDocumentType(
  documentType: DocumentType,
  codex: CodexFile | DocumentCodexDto | undefined | null,
): CodexFile {
  if (!canDocumentHaveCodex(documentType)) {
    return { ...EMPTY_CODEX_FILE };
  }
  return codexFromDto(codex as DocumentCodexDto | undefined);
}

/** ~30s heartbeat — well under the ~90s server TTL. */
export const LOCK_RENEW_INTERVAL_MS = 30_000;

/** Build editor metadata (title/typography/pageLayout/…) from a loaded document. */
export function metadataFromLoadedDocument(doc: DocumentResponseDto): DocumentMetadata {
  const documentType: DocumentType = doc.documentType ?? 'publication';
  return {
    title: doc.title,
    author: doc.author ?? '',
    language: doc.language,
    typography: resolveDocumentTypography(doc.typography).id,
    pageLayout: pageLayoutFromApi(doc.pageLayout),
    documentType,
    editorAddons: normalizeDocumentEditorAddons(doc.editorAddons),
  };
}

/**
 * Whether to re-seed the editor session from a freshly fetched document.
 *
 * Server wins for peers that do not hold the edit lock (including dirty
 * read-only views). Lock holders keep local dirty edits until save / If-Match.
 */
export function shouldRehydrateEditorFromServer(
  serverRevision: number,
  localRevision: number,
  hasUnsavedChanges: boolean,
  options?: { isReadOnly?: boolean; holdsLock?: boolean },
): boolean {
  if (!(serverRevision > localRevision)) return false;
  const isReadOnly = options?.isReadOnly === true;
  const holdsLock = options?.holdsLock ?? true;
  if (isReadOnly || !holdsLock) return true;
  return !hasUnsavedChanges;
}

/** Session fields derived from a GET document response for remote rehydrate. */
export type RemoteEditorSnapshot = {
  body: string;
  notes: DocumentNoteRecord[];
  codex: CodexFile;
  metadata: DocumentMetadata;
  revision: number;
  pageCount: number | null;
};

export type RemoteEditorSnapshotOptions = {
  /**
   * Notes already in the editor session. Used when the GET payload omits `notes`
   * (meta-only / stale cache shape) so rehydrate does not wipe the panel.
   */
  previousNotes?: DocumentNoteRecord[];
};

/**
 * Map a GET document into editor session fields for remote-event / cache rehydrate.
 *
 * Trusts server `notes` when the document type allows them (same as iOS and
 * own-save apply). Citation pruning stays on save / type-change paths — re-running
 * it here emptied the notes panel whenever wire markers and the JS citation regex
 * briefly disagreed, or when `notes` was omitted from the payload.
 */
export function remoteEditorSnapshotFromDocument(
  loaded: DocumentResponseDto,
  options?: RemoteEditorSnapshotOptions,
): RemoteEditorSnapshot {
  const body = loaded.body ?? '';
  const metadata = metadataFromLoadedDocument(loaded);
  const notes = notesFromServerDocument(
    metadata.documentType,
    loaded.notes,
    options?.previousNotes,
  );
  const codex = codexForDocumentType(metadata.documentType, loaded.codex);
  return {
    body,
    notes,
    codex,
    metadata,
    revision: loaded.revision,
    pageCount: pageCountFromResponse(loaded),
  };
}

/** Notes for a server document snapshot — no citation filter (server already validated). */
export function notesFromServerDocument(
  documentType: DocumentType,
  serverNotes: DocumentNoteRecord[] | undefined,
  previousNotes: DocumentNoteRecord[] = [],
): DocumentNoteRecord[] {
  if (!canDocumentHaveNotes(documentType)) return [];
  if (serverNotes !== undefined) return serverNotes;
  return previousNotes;
}

/**
 * Prefer a response pageLayout only when it carries a real preset.
 * Empty `{}` from a broken serializer would otherwise resolve to pocket and
 * overwrite an optimistic A4/custom update.
 */
export function pageLayoutFromResponse(
  raw: unknown,
  fallback: DocumentPageLayout,
): DocumentPageLayout {
  if (
    raw &&
    typeof raw === 'object' &&
    'preset' in raw &&
    typeof (raw as { preset: unknown }).preset === 'string'
  ) {
    return pageLayoutFromApi(raw);
  }
  return pageLayoutFromApi(fallback);
}

/** API fields not yet in generated.ts until `npm run codegen` (API up). */
export type DocumentPaginationFields = {
  pageCount?: number;
  pageBreaks?: unknown;
};

export function pageCountFromResponse(raw: unknown): number | null {
  if (
    raw &&
    typeof raw === 'object' &&
    'pageCount' in raw &&
    typeof (raw as DocumentPaginationFields).pageCount === 'number' &&
    ((raw as DocumentPaginationFields).pageCount as number) > 0
  ) {
    return (raw as DocumentPaginationFields).pageCount as number;
  }
  return null;
}

export function isLockedError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status: unknown }).status === 423
  );
}

export function lockHeldFromError(err: unknown): DocumentLockedResponseDto | null {
  if (!isLockedError(err)) return null;
  const data = (err as { data?: DocumentLockedResponseDto }).data;
  if (!data || typeof data.lockedBy !== 'string') return null;
  return {
    message: data.message ?? 'Document is locked by another user',
    lockedBy: data.lockedBy,
    lockedAt: data.lockedAt,
    lockExpiresAt: data.lockExpiresAt ?? '',
  };
}

export function queryErrorStatus(error: unknown): number | null {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  ) {
    return (error as { status: number }).status;
  }
  return null;
}

export function createDocumentNoteId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `note-${Date.now().toString(36)}`;
}
