/** Per-document editor toolbar addons (persisted on the document row + meta.json). */
export type DocumentEditorAddons = {
  math: boolean;
};

export const DEFAULT_DOCUMENT_EDITOR_ADDONS: DocumentEditorAddons = {
  math: false,
};

/** Coerce wire / DB / package values to a valid addon shape. */
export function normalizeDocumentEditorAddons(raw: unknown): DocumentEditorAddons {
  if (raw === undefined || raw === null) {
    return { ...DEFAULT_DOCUMENT_EDITOR_ADDONS };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_DOCUMENT_EDITOR_ADDONS };
  }
  const math = (raw as { math?: unknown }).math;
  if (typeof math === 'boolean') {
    return { math };
  }
  return { ...DEFAULT_DOCUMENT_EDITOR_ADDONS };
}
