import { BadRequestException } from '@nestjs/common';
import {
  canDocumentHaveNotes,
  requireHexabatzCoreWasm,
  type DocumentNoteRecord,
  type DocumentType,
} from 'ts-shared';

function citedNoteIds(body: string): Set<string> {
  return new Set(
    requireHexabatzCoreWasm()
      .parseNoteLinks(body)
      .map((link) => link.noteId),
  );
}

/**
 * Validate notes based on documentType constraints.
 * - plain documents cannot have any notes
 * - poem / publication notes must be cited in the body
 */
export function validateNotes(
  documentType: DocumentType,
  notes: DocumentNoteRecord[],
  body: string,
): void {
  if (notes.length === 0) return;

  if (!canDocumentHaveNotes(documentType)) {
    throw new BadRequestException(`Documents of type '${documentType}' cannot have notes`);
  }

  const cited = citedNoteIds(body);
  if (notes.some((note) => !cited.has(note.id))) {
    throw new BadRequestException(`Documents of type '${documentType}' can only have cited notes`);
  }
}

/**
 * Drop notes forbidden by documentType (used when type changes via PATCH).
 * - plain → none
 * - poem / publication → cited footnotes only
 */
export function pruneNotesForDocumentType(
  documentType: DocumentType,
  notes: DocumentNoteRecord[],
  body: string,
): DocumentNoteRecord[] {
  if (!canDocumentHaveNotes(documentType)) return [];
  const cited = citedNoteIds(body);
  return notes.filter((note) => cited.has(note.id));
}

export function notesSearchText(notes: DocumentNoteRecord[]): string {
  return notes
    .map((note) => note.body.replace(/\s+/g, ' ').trim())
    .filter((text) => text.length > 0)
    .join(' ');
}
