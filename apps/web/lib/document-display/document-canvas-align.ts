import type { DocumentDisplaySurface } from '@/lib/document-display/document-display-surface';

export type DocumentCanvasAlign = 'center' | 'left';

const STORAGE_KEYS: Record<DocumentDisplaySurface, string> = {
  editor: 'hexabatz:documentCanvasAlign',
  public: 'hexabatz:public:documentCanvasAlign',
};

export function readDocumentCanvasAlign(
  surface: DocumentDisplaySurface = 'editor',
): DocumentCanvasAlign {
  if (typeof window === 'undefined') return 'center';
  const raw = localStorage.getItem(STORAGE_KEYS[surface]);
  return raw === 'left' ? 'left' : 'center';
}

export function writeDocumentCanvasAlign(
  align: DocumentCanvasAlign,
  surface: DocumentDisplaySurface = 'editor',
): void {
  localStorage.setItem(STORAGE_KEYS[surface], align);
}
