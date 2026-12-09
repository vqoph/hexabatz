import type { Document } from '@/domain/entities/document.entity';
import type { DocumentMetaFile } from '../ports/document-file-store.port';
import type { DocumentFields } from '../types/document.types';

const DOCUMENT_FIELD_KEYS = [
  'title',
  'author',
  'language',
  'typography',
  'documentType',
  'pageLayout',
  'editorAddons',
] as const satisfies readonly (keyof DocumentFields)[];

/** `meta.json` snapshot of a registry row; `overrides` win (clientId, fallbacks from old meta). */
export function buildDocumentMeta(
  {
    id,
    title,
    revision,
    updatedAt,
    documentType,
    author,
    language,
    typography,
    pageLayout,
    editorAddons,
  }: Document,
  overrides: Partial<DocumentMetaFile> = {},
): DocumentMetaFile {
  return {
    id,
    title,
    revision,
    updatedAt: updatedAt?.toISOString() ?? new Date().toISOString(),
    documentType,
    author,
    language,
    typography,
    pageLayout,
    editorAddons,
    ...overrides,
  };
}

/** In-memory counterpart of `DocumentRepositoryPort.update` (no flush): skips `undefined`. */
export function applyDocumentFields(document: Document, fields: DocumentFields): void {
  for (const key of DOCUMENT_FIELD_KEYS) {
    const value = fields[key];
    if (value !== undefined) Object.assign(document, { [key]: value });
  }
}
