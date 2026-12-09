import { describe, expect, it } from 'vitest';
import type { CodexFile } from './codex';
import {
  DOCUMENT_PACKAGE_EXTENSION,
  DOCUMENT_PACKAGE_FORMAT,
  DocumentPackageError,
  LEGACY_DOCUMENT_PACKAGE_EXTENSION,
  LEGACY_DOCUMENT_PACKAGE_FORMAT,
  buildDocumentPackage,
  parseDocumentPackage,
  serializeDocumentPackage,
} from './document-package';

const sampleCodex: CodexFile = {
  cards: [
    {
      id: 'card-1',
      title: 'Hero',
      body: 'Main character',
      layer: 'fabula',
      tags: ['person'],
      kind: 'Character',
      position: { x: 10, y: 20 },
      order: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'card-2',
      title: 'Rival',
      body: '',
      layer: 'sjuzhet',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  relations: [
    {
      id: 'rel-1',
      sourceId: 'card-1',
      targetId: 'card-2',
      label: 'opposes',
    },
  ],
};

function basePackageDocument(
  format: typeof DOCUMENT_PACKAGE_FORMAT | typeof LEGACY_DOCUMENT_PACKAGE_FORMAT,
  overrides: Record<string, unknown> = {},
) {
  return {
    format,
    version: 1,
    exportedAt: '2026-01-01T00:00:00.000Z',
    document: {
      title: 'Story',
      body: '# Hello',
      notes: [],
      ...overrides,
    },
  };
}

describe('document-package', () => {
  it('exports the new wire format and extension', () => {
    expect(DOCUMENT_PACKAGE_FORMAT).toBe('hexabatz-document');
    expect(DOCUMENT_PACKAGE_EXTENSION).toBe('.hexabatz');
    expect(LEGACY_DOCUMENT_PACKAGE_FORMAT).toBe('monkeytype-document');
    expect(LEGACY_DOCUMENT_PACKAGE_EXTENSION).toBe('.monkeytype');
  });

  it('builds packages with the new format', () => {
    const built = buildDocumentPackage({
      title: 'Story',
      body: '',
      notes: [],
    });
    expect(built.format).toBe(DOCUMENT_PACKAGE_FORMAT);
  });

  it('round-trips a package with codex cards and relations', () => {
    const built = buildDocumentPackage({
      title: 'Story',
      documentType: 'publication',
      body: '# Hello',
      notes: [],
      codex: sampleCodex,
    });

    const parsed = parseDocumentPackage(serializeDocumentPackage(built));

    expect(parsed.format).toBe(DOCUMENT_PACKAGE_FORMAT);
    expect(parsed.document.codex).toEqual({
      cards: [
        {
          id: 'card-1',
          title: 'Hero',
          body: 'Main character',
          layer: 'fabula',
          tags: ['Person', 'Character'],
          position: { x: 10, y: 20 },
          order: 1,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 'card-2',
          title: 'Rival',
          body: '',
          layer: 'sjuzhet',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      relations: sampleCodex.relations,
    });
  });

  it('parses legacy monkeytype-document packages (read-only)', () => {
    const parsed = parseDocumentPackage(basePackageDocument(LEGACY_DOCUMENT_PACKAGE_FORMAT));
    expect(parsed.format).toBe(DOCUMENT_PACKAGE_FORMAT);
    expect(parsed.document.codex).toBeUndefined();
  });

  it('parses packages without a codex field', () => {
    const parsed = parseDocumentPackage(basePackageDocument(DOCUMENT_PACKAGE_FORMAT));
    expect(parsed.document.codex).toBeUndefined();
  });

  it('omits codex from build when undefined', () => {
    const built = buildDocumentPackage({
      title: 'Story',
      body: '',
      notes: [],
    });
    expect('codex' in built.document).toBe(false);
  });

  it('rejects a malformed codex', () => {
    expect(() =>
      parseDocumentPackage(
        basePackageDocument(DOCUMENT_PACKAGE_FORMAT, {
          codex: { cards: 'nope', relations: [] },
        }),
      ),
    ).toThrow(DocumentPackageError);

    expect(() =>
      parseDocumentPackage(
        basePackageDocument(DOCUMENT_PACKAGE_FORMAT, {
          codex: {
            cards: [{ id: 'x', title: 't', body: 'b' }],
            relations: [],
          },
        }),
      ),
    ).toThrow(/createdAt/);
  });

  it('rejects unknown package formats', () => {
    expect(() =>
      parseDocumentPackage({
        format: 'other-document',
        version: 1,
        exportedAt: '2026-01-01T00:00:00.000Z',
        document: { title: 'Story', body: '', notes: [] },
      }),
    ).toThrow(/Unsupported package format/);
  });
});
