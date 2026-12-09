import type { DocumentDisplaySurface } from '@/lib/document-display/document-display-surface';

export type DocumentPagesLayout = 'single' | 'facing';

const STORAGE_KEYS: Record<DocumentDisplaySurface, string> = {
  editor: 'hexabatz:documentPagesLayout',
  public: 'hexabatz:public:documentPagesLayout',
};

export function readDocumentPagesLayout(
  surface: DocumentDisplaySurface = 'editor',
): DocumentPagesLayout {
  if (typeof window === 'undefined') return 'single';
  const raw = localStorage.getItem(STORAGE_KEYS[surface]);
  return raw === 'facing' ? 'facing' : 'single';
}

export function writeDocumentPagesLayout(
  layout: DocumentPagesLayout,
  surface: DocumentDisplaySurface = 'editor',
): void {
  localStorage.setItem(STORAGE_KEYS[surface], layout);
}
