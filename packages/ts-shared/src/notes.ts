import { requireHexabatzCoreWasm } from './wasm/core-api';

export interface DocumentNoteRecord {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentNotesFile {
  notes: DocumentNoteRecord[];
}

export interface NoteScope {
  type: 'document' | 'chapter';
  chapterLine?: number;
  chapterTitle?: string;
}

export interface ResolvedDocumentNote extends DocumentNoteRecord {
  isLinked: boolean;
  displayNumber?: number;
  scope: NoteScope;
  linkLines: number[];
}

export interface ResolvedNotesGroup {
  scope: NoteScope;
  cited: ResolvedDocumentNote[];
}

export interface ResolvedNotesResult {
  groups: ResolvedNotesGroup[];
  notes: ResolvedDocumentNote[];
}

export interface DocumentChapter {
  line: number;
  title: string;
}

export interface ParsedNoteLink {
  noteId: string;
  line: number;
  label: string;
  start: number;
  end: number;
}

/** One `[label](note:id)` occurrence (offsets from core {@link parseNoteLinks}). */
export type NoteLinkMatch = {
  start: number;
  end: number;
  label: string;
  noteId: string;
  full: string;
};

/**
 * Find all `[label](note:id)` links via hexabatz-core WASM.
 * SoT: no TypeScript parse fallback.
 */
export function findNoteLinks(markdown: string): NoteLinkMatch[] {
  return requireHexabatzCoreWasm()
    .parseNoteLinks(markdown)
    .map((link) => ({
      start: link.start,
      end: link.end,
      label: link.label,
      noteId: link.noteId,
      full: markdown.slice(link.start, link.end),
    }));
}

export function scopeKey(scope: NoteScope): string {
  if (scope.type === 'document') return 'document';
  return `chapter:${scope.chapterLine ?? 0}`;
}

export function findResolvedNote(
  result: ResolvedNotesResult,
  id: string,
): ResolvedDocumentNote | undefined {
  return result.notes.find((n) => n.id === id);
}
