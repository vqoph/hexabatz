import type { DocumentDisplaySurface } from '@/lib/document-display/document-display-surface';
import {
  DEFAULT_NOTE_CITATION_STYLE,
  type NoteCitationStyle,
} from '@/lib/notes/note-citation-style';

const STORAGE_KEYS: Record<DocumentDisplaySurface, string> = {
  editor: 'hexabatz:noteCitationStyle',
  public: 'hexabatz:public:noteCitationStyle',
};

export function readNoteCitationStyle(
  surface: DocumentDisplaySurface = 'editor',
): NoteCitationStyle {
  if (typeof window === 'undefined') return DEFAULT_NOTE_CITATION_STYLE;
  const raw = localStorage.getItem(STORAGE_KEYS[surface]);
  return raw === 'parentheses' ? 'parentheses' : 'brackets';
}

export function writeNoteCitationStyle(
  style: NoteCitationStyle,
  surface: DocumentDisplaySurface = 'editor',
): void {
  localStorage.setItem(STORAGE_KEYS[surface], style);
}

export { DEFAULT_NOTE_CITATION_STYLE, type NoteCitationStyle };
