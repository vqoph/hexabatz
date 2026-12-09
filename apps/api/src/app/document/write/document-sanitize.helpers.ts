import {
  normalizeDocumentEditorAddons,
  requireHexabatzCoreWasm,
  type DocumentEditorAddons,
  type DocumentPageLayout,
} from 'ts-shared';
import type { DocumentFields } from '../types/document.types';

const BODY_EXCERPT_MAX = 2000;

export function buildBodyExcerpt(body: string): string {
  const normalized = body.replace(/\s+/g, ' ').trim();
  if (normalized.length <= BODY_EXCERPT_MAX) return normalized;
  return normalized.slice(0, BODY_EXCERPT_MAX);
}

export function sanitizePageLayout(raw: unknown): DocumentPageLayout {
  return requireHexabatzCoreWasm().resolveDocumentPageLayout(raw);
}

export function sanitizeEditorAddons(raw: unknown): DocumentEditorAddons {
  return normalizeDocumentEditorAddons(raw);
}

/** Sanitized layout/addons for the keys the caller actually sent (others stay absent). */
export function sanitizeLayoutInput({
  pageLayout,
  editorAddons,
}: Pick<DocumentFields, 'pageLayout' | 'editorAddons'>): Pick<
  DocumentFields,
  'pageLayout' | 'editorAddons'
> {
  return {
    ...(pageLayout !== undefined ? { pageLayout: sanitizePageLayout(pageLayout) } : {}),
    ...(editorAddons !== undefined ? { editorAddons: sanitizeEditorAddons(editorAddons) } : {}),
  };
}
