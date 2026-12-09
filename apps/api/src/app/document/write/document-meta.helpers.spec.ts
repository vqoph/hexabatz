import { applyDocumentFields, buildDocumentMeta } from './document-meta.helpers';
import type { Document } from '@/domain/entities/document.entity';

function makeDocument(overrides: Partial<Document> = {}): Document {
  return {
    id: 'doc-1',
    title: 'Title',
    revision: 3,
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    documentType: 'publication',
    author: 'Author',
    language: 'en',
    typography: 'literata',
    pageLayout: { preset: 'pocket' },
    editorAddons: { math: false },
    ...overrides,
  } as Document;
}

describe('document-meta.helpers', () => {
  describe('buildDocumentMeta', () => {
    it('snapshots the registry row', () => {
      expect(buildDocumentMeta(makeDocument())).toEqual({
        id: 'doc-1',
        title: 'Title',
        revision: 3,
        updatedAt: '2024-01-01T00:00:00.000Z',
        documentType: 'publication',
        author: 'Author',
        language: 'en',
        typography: 'literata',
        pageLayout: { preset: 'pocket' },
        editorAddons: { math: false },
      });
    });

    it('falls back to now when the row has no updatedAt yet', () => {
      const before = Date.now();
      const { updatedAt } = buildDocumentMeta(makeDocument({ updatedAt: undefined }));

      expect(Date.parse(updatedAt)).toBeGreaterThanOrEqual(before);
      expect(Date.parse(updatedAt)).toBeLessThanOrEqual(Date.now());
    });

    it('lets overrides win over the row', () => {
      const meta = buildDocumentMeta(makeDocument(), {
        clientId: 'tab-a',
        updatedAt: '2023-06-01T00:00:00.000Z',
        author: 'Meta author',
      });

      expect(meta).toEqual(
        expect.objectContaining({
          clientId: 'tab-a',
          updatedAt: '2023-06-01T00:00:00.000Z',
          author: 'Meta author',
          title: 'Title',
        }),
      );
    });
  });

  describe('applyDocumentFields', () => {
    it('assigns the provided fields', () => {
      const document = makeDocument();

      applyDocumentFields(document, {
        title: 'Renamed',
        typography: 'inter',
        documentType: 'poem',
        pageLayout: { preset: 'a4' },
      });

      expect(document).toEqual(
        expect.objectContaining({
          title: 'Renamed',
          typography: 'inter',
          documentType: 'poem',
          pageLayout: { preset: 'a4' },
        }),
      );
    });

    it('keeps current values for undefined fields', () => {
      const document = makeDocument();

      applyDocumentFields(document, { title: undefined, author: undefined, language: 'fr' });

      expect(document.title).toBe('Title');
      expect(document.author).toBe('Author');
      expect(document.language).toBe('fr');
    });

    it('ignores keys that are not document fields', () => {
      const document = makeDocument();
      const input = { title: 'Renamed', body: 'ignored', revision: 99 };

      applyDocumentFields(document, input);

      expect(document.title).toBe('Renamed');
      expect(document.revision).toBe(3);
      expect(document).not.toHaveProperty('body');
    });
  });
});
