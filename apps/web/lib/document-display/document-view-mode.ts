import type { DocumentDisplaySurface } from '@/lib/document-display/document-display-surface';

export type DocumentViewMode = 'pages' | 'scroll';

const STORAGE_KEYS: Record<DocumentDisplaySurface, string> = {
  editor: 'hexabatz:documentViewMode',
  public: 'hexabatz:public:documentViewMode',
};

export function readDocumentViewMode(surface: DocumentDisplaySurface = 'editor'): DocumentViewMode {
  if (typeof window === 'undefined') return 'scroll';
  const key = STORAGE_KEYS[surface];
  const raw = localStorage.getItem(key);
  // Migrate legacy "book" id to "pages".
  if (raw === 'pages' || raw === 'book') {
    if (raw === 'book') {
      localStorage.setItem(key, 'pages');
    }
    return 'pages';
  }
  return 'scroll';
}

export function writeDocumentViewMode(
  mode: DocumentViewMode,
  surface: DocumentDisplaySurface = 'editor',
): void {
  localStorage.setItem(STORAGE_KEYS[surface], mode);
}
