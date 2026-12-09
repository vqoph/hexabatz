import type { DocumentDisplaySurface } from '@/lib/document-display/document-display-surface';

/** Scroll (déroulé) column width: roomy ~⅔ canvas, or match pages preview. */
export type DocumentScrollWidth = 'comfort' | 'page';

const STORAGE_KEYS: Record<DocumentDisplaySurface, string> = {
  editor: 'hexabatz:documentScrollWidth',
  public: 'hexabatz:public:documentScrollWidth',
};

export function readDocumentScrollWidth(
  surface: DocumentDisplaySurface = 'editor',
): DocumentScrollWidth {
  if (typeof window === 'undefined') return 'comfort';
  const raw = localStorage.getItem(STORAGE_KEYS[surface]);
  return raw === 'page' ? 'page' : 'comfort';
}

export function writeDocumentScrollWidth(
  width: DocumentScrollWidth,
  surface: DocumentDisplaySurface = 'editor',
): void {
  localStorage.setItem(STORAGE_KEYS[surface], width);
}
