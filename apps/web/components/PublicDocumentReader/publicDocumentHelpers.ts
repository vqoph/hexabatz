import type { DocumentNoteDto } from '@/store/api/generated';
import type { DocumentNoteRecord, DocumentType } from 'ts-shared';

export function resolvePublicDocumentType(raw: string | undefined): DocumentType {
  if (raw === 'plain' || raw === 'publication' || raw === 'poem') return raw;
  return 'publication';
}

export function notesFromDto(notes: DocumentNoteDto[] | undefined): DocumentNoteRecord[] {
  if (!notes?.length) return [];
  return notes.map((note) => ({
    id: note.id,
    body: note.body,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  }));
}
