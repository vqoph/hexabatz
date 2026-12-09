import { BadRequestException } from '@nestjs/common';
import type { CodexFile } from 'ts-shared';

const normalizeCodexFileTags = jest.fn();
const canDocumentHaveCodex = jest.fn((documentType: string) => documentType === 'publication');

jest.mock('ts-shared', () => {
  const actual = jest.requireActual<typeof import('ts-shared')>('ts-shared');
  return {
    ...actual,
    normalizeCodexFileTags: (...args: unknown[]) => normalizeCodexFileTags(...args),
    canDocumentHaveCodex: (...args: [string]) => canDocumentHaveCodex(...args),
  };
});

import { normalizeCodexFile, pruneCodexForDocumentType, validateCodex } from './codex.support';
import { emptyCodexFile } from './codex.types';

const sample: CodexFile = {
  cards: [{ id: 'c1', title: 'A', body: '', createdAt: 't', updatedAt: 't' }],
  relations: [],
};

describe('codex.support', () => {
  beforeEach(() => {
    normalizeCodexFileTags.mockReset();
    canDocumentHaveCodex.mockClear();
    canDocumentHaveCodex.mockImplementation(
      (documentType: string) => documentType === 'publication',
    );
  });

  it('normalizeCodexFile returns empty when shape is invalid', () => {
    expect(normalizeCodexFile(undefined)).toEqual(emptyCodexFile());
    expect(normalizeCodexFile(null)).toEqual(emptyCodexFile());
    expect(normalizeCodexFile({ cards: null as unknown as [], relations: [] })).toEqual(
      emptyCodexFile(),
    );
    expect(normalizeCodexFileTags).not.toHaveBeenCalled();
  });

  it('normalizeCodexFile delegates valid payloads to ts-shared then canonicalizes dates', () => {
    normalizeCodexFileTags.mockReturnValue({
      cards: [
        {
          id: 'c1',
          title: 'A',
          body: '',
          createdAt: '2024-01-02T03:04:05.000Z',
          updatedAt: 'not-a-date',
        },
      ],
      relations: [],
    });
    expect(normalizeCodexFile(sample)).toEqual({
      cards: [
        {
          id: 'c1',
          title: 'A',
          body: '',
          createdAt: '2024-01-02T03:04:05.000Z',
          updatedAt: 'not-a-date',
        },
      ],
      relations: [],
    });
    expect(normalizeCodexFileTags).toHaveBeenCalledWith(sample);
  });

  it('pruneCodexForDocumentType clears codex when the document type forbids it', () => {
    expect(pruneCodexForDocumentType('plain', sample)).toEqual(emptyCodexFile());
  });

  it('pruneCodexForDocumentType keeps codex when allowed', () => {
    expect(pruneCodexForDocumentType('publication', sample)).toBe(sample);
  });

  it('rejects non-empty codex on document types that cannot have one', () => {
    expect(() => validateCodex('plain', sample)).toThrow(BadRequestException);
    expect(() => validateCodex('plain', sample)).toThrow(
      "Documents of type 'plain' cannot have a Codex",
    );
  });

  it('allows empty codex on document types that cannot have one', () => {
    expect(() => validateCodex('plain', emptyCodexFile())).not.toThrow();
  });

  it('rejects relations that reference unknown cards', () => {
    const bad: CodexFile = {
      cards: sample.cards,
      relations: [{ id: 'r1', sourceId: 'c1', targetId: 'missing' }],
    };
    expect(() => validateCodex('publication', bad)).toThrow(
      'Codex relation references unknown card id',
    );
  });

  it('accepts a valid publication codex', () => {
    expect(() => validateCodex('publication', sample)).not.toThrow();
  });
});
