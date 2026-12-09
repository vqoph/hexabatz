import { BadRequestException } from '@nestjs/common';
import type { DocumentNoteRecord } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import {
  notesSearchText,
  pruneNotesForDocumentType,
  validateNotes,
} from './document-notes.helpers';

function makeNote(
  overrides: Partial<DocumentNoteRecord> & Pick<DocumentNoteRecord, 'id'>,
): DocumentNoteRecord {
  return {
    body: 'note body',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('document-notes.helpers', () => {
  const body = '# Title\n\nHello world.\n';
  const linkedBody = 'See [n](note:cited).';
  const cited = makeNote({ id: 'cited' });
  const notCited = makeNote({ id: 'not-cited' });

  // Note links are parsed by hexabatz-core; Nest does this at bootstrap.
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  describe('validateNotes', () => {
    it('allows empty notes for any type', () => {
      expect(() => validateNotes('plain', [], body)).not.toThrow();
      expect(() => validateNotes('poem', [], body)).not.toThrow();
      expect(() => validateNotes('publication', [], body)).not.toThrow();
    });

    it('rejects any notes on plain documents', () => {
      expect(() => validateNotes('plain', [cited], linkedBody)).toThrow(BadRequestException);
      expect(() => validateNotes('plain', [cited], linkedBody)).toThrow(/cannot have notes/);
    });

    it.each(['poem', 'publication'] as const)('rejects notes that are not cited on %s', (type) => {
      expect(() => validateNotes(type, [cited, notCited], linkedBody)).toThrow(
        /can only have cited notes/,
      );
    });

    it.each(['poem', 'publication'] as const)('allows cited notes on %s', (type) => {
      expect(() => validateNotes(type, [cited], linkedBody)).not.toThrow();
    });
  });

  describe('pruneNotesForDocumentType', () => {
    const notes = [cited, notCited];

    it('drops all notes for plain', () => {
      expect(pruneNotesForDocumentType('plain', notes, linkedBody)).toEqual([]);
    });

    it.each(['poem', 'publication'] as const)(
      'keeps only notes cited in the body for %s',
      (type) => {
        expect(pruneNotesForDocumentType(type, notes, linkedBody)).toEqual([cited]);
      },
    );
  });

  describe('notesSearchText', () => {
    it('joins trimmed note bodies and skips blank ones', () => {
      expect(
        notesSearchText([
          makeNote({ id: 'a', body: '  one  two  ' }),
          makeNote({ id: 'b', body: '   ' }),
          makeNote({ id: 'c', body: 'three' }),
        ]),
      ).toBe('one two three');
    });

    it('returns an empty string without notes', () => {
      expect(notesSearchText([])).toBe('');
    });
  });
});
