import { DocumentPaginationUseCases } from '@/app/document/pagination/document-pagination.use-cases';
import { DocumentRepositoryPort } from '@/app/document/ports/document.repository.port';
import { DocumentFileStorePort } from '@/app/document/ports/document-file-store.port';
import { ThumbnailStorePort } from '@/app/document/ports/thumbnail-store.port';
import type { ListThumbnailGeneratorPort } from '../ports/list-thumbnail-generator.port';
import { computePreviewInputHash } from '../preview/preview-input-hash';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import type { Document } from '@/domain/entities/document.entity';

describe('DocumentPaginationUseCases.recomputePagination', () => {
  const useCases = Object.create(
    DocumentPaginationUseCases.prototype,
  ) as DocumentPaginationUseCases;

  // Pagination runs on hexabatz-core; Nest does this at bootstrap.
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('returns pageCount 1 and empty breaks for empty body', () => {
    const result = useCases.recomputePagination('', { preset: 'pocket' }, 'literata');
    expect(result.pageCount).toBe(1);
    expect(result.breaks).toEqual([]);
  });

  it('paginates long prose into multiple pocket pages', () => {
    const paragraph = Array.from(
      { length: 40 },
      () => 'cherche couturiere dans le quartier pour un ourlet rapide et soigne.',
    ).join(' ');
    const body = `${paragraph}\n\n${paragraph}\n\n${paragraph}`;
    const result = useCases.recomputePagination(body, { preset: 'pocket' }, 'literata');
    expect(result.pageCount).toBeGreaterThan(1);
    expect(result.breaks.length).toBe(result.pageCount - 1);
    for (const br of result.breaks) {
      expect(br).toEqual(
        expect.objectContaining({
          pos: expect.any(Number),
          trailingSpacePx: expect.any(Number),
        }),
      );
      expect(Object.keys(br).sort()).toEqual(['pos', 'trailingSpacePx']);
    }
  });

  it('repaginate() stores the snapshot on the document and returns it', () => {
    const document = {
      pageLayout: { preset: 'a4' },
      typography: 'literata',
      pageCount: 99,
      pageBreaks: [{ pos: 1, trailingSpacePx: 1 }],
    } as unknown as Document;
    const body = 'Hello world.\n\nSecond paragraph.';

    const snapshot = useCases.repaginate(document, body);

    expect(snapshot).toEqual(useCases.recomputePagination(body, { preset: 'a4' }, 'literata'));
    expect(document.pageCount).toBe(snapshot.pageCount);
    expect(document.pageBreaks).toEqual(snapshot.breaks);
  });

  it('paginate() mirrors recomputePagination', () => {
    const body = 'Hello world.\n\nSecond paragraph.';
    const viaPaginate = useCases.paginate({
      body,
      pageLayout: { preset: 'a4' },
      typography: 'literata',
    });
    const viaRecompute = useCases.recomputePagination(body, { preset: 'a4' }, 'literata');
    expect(viaPaginate).toEqual(viaRecompute);
  });
});

describe('DocumentPaginationUseCases list thumbnails', () => {
  let useCases: DocumentPaginationUseCases;
  let documentRepository: {
    findById: jest.Mock;
    findAll: jest.Mock;
    save: jest.Mock;
  };
  let thumbnailStore: {
    delete: jest.Mock;
    put: jest.Mock;
    keyFor: jest.Mock;
  };
  let thumbnailGenerator: { render: jest.Mock };
  let fileStore: {
    readContent: jest.Mock;
  };

  const documentId = 'doc-thumb-1';
  const body = '# Title\n\nFirst paragraph.\n';
  const pageLayout = { preset: 'pocket' as const };
  const typography = 'literata' as const;

  function makeDocument(overrides: Partial<Document> = {}): Document {
    return {
      id: documentId,
      title: 'Title',
      typography,
      pageLayout,
      documentType: 'publication',
      pageCount: 1,
      pageBreaks: [],
      listPreviewInputHash: null,
      listThumbnailLightKey: null,
      listThumbnailDarkKey: null,
      revision: 1,
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as Document;
  }

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn(),
      findAll: jest.fn(),
      save: jest.fn().mockImplementation(async (doc: Document) => doc),
    };
    thumbnailStore = {
      delete: jest.fn().mockResolvedValue(undefined),
      put: jest.fn().mockResolvedValue(undefined),
      keyFor: jest
        .fn()
        .mockImplementation(
          (_id: string, variant: 'light' | 'dark') => `thumbnails/${documentId}/${variant}.png`,
        ),
    };
    thumbnailGenerator = {
      render: jest.fn().mockResolvedValue(Buffer.from('png')),
    };
    fileStore = {
      readContent: jest.fn().mockResolvedValue(body),
    };

    useCases = new DocumentPaginationUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      fileStore as unknown as DocumentFileStorePort,
      thumbnailStore as unknown as ThumbnailStorePort,
      thumbnailGenerator as unknown as ListThumbnailGeneratorPort,
    );
  });

  it('computePreviewInputHash changes when body changes', () => {
    const hashA = computePreviewInputHash(body, pageLayout, typography, []);
    const hashB = computePreviewInputHash(`${body}\nMore.`, pageLayout, typography, []);
    expect(hashA).not.toEqual(hashB);
  });

  it('skips thumbnail generation when preview input hash is unchanged', async () => {
    const breaks = useCases.recomputePagination(body, pageLayout, typography).breaks;
    const document = makeDocument();
    const inputHash = computePreviewInputHash(body, pageLayout, typography, breaks, {
      documentType: document.documentType,
      title: document.title,
      author: document.author,
    });
    document.listPreviewInputHash = inputHash;

    await useCases.maybeRegenerateListThumbnail(document, body, breaks);

    expect(thumbnailStore.delete).not.toHaveBeenCalled();
    expect(thumbnailGenerator.render).not.toHaveBeenCalled();
    expect(thumbnailStore.put).not.toHaveBeenCalled();
    expect(documentRepository.save).not.toHaveBeenCalled();
  });

  it('generates light/dark thumbnails and persists keys when hash changes', async () => {
    const breaks = useCases.recomputePagination(body, pageLayout, typography).breaks;
    const document = makeDocument();

    await useCases.maybeRegenerateListThumbnail(document, body, breaks);

    expect(thumbnailStore.delete).toHaveBeenCalledWith(documentId);
    expect(thumbnailGenerator.render).toHaveBeenCalledTimes(2);
    expect(thumbnailGenerator.render).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        variant: 'light',
        documentType: 'publication',
        title: document.title,
        author: document.author,
      }),
    );
    expect(thumbnailStore.put).toHaveBeenCalledWith(documentId, 'light', expect.any(Buffer));
    expect(thumbnailStore.put).toHaveBeenCalledWith(documentId, 'dark', expect.any(Buffer));
    expect(document.listPreviewInputHash).toEqual(
      computePreviewInputHash(body, pageLayout, typography, breaks, {
        documentType: document.documentType,
        title: document.title,
        author: document.author,
      }),
    );
    expect(document.listThumbnailLightKey).toBe(`thumbnails/${documentId}/light.png`);
    expect(document.listThumbnailDarkKey).toBe(`thumbnails/${documentId}/dark.png`);
    expect(documentRepository.save).toHaveBeenCalledWith(document);
  });

  it('regenerates thumbnails for every document and counts failures', async () => {
    const okDoc = makeDocument({
      id: 'doc-ok',
      listPreviewInputHash: 'unchanged-content-hash',
    });
    const badDoc = makeDocument({ id: 'doc-bad' });
    documentRepository.findAll.mockResolvedValue([okDoc, badDoc]);
    fileStore.readContent.mockImplementation(async (id: string) => {
      if (id === 'doc-bad') throw new Error('missing file');
      return body;
    });

    const result = await useCases.regenerateAllListThumbnails();

    expect(result.processed).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.errors).toEqual(['doc-bad: missing file']);
    expect(thumbnailGenerator.render).toHaveBeenCalledTimes(2);
    expect(documentRepository.save).toHaveBeenCalledWith(okDoc);
    expect(okDoc.listPreviewInputHash).toEqual(
      computePreviewInputHash(body, pageLayout, typography, okDoc.pageBreaks ?? [], {
        documentType: okDoc.documentType,
        title: okDoc.title,
        author: okDoc.author,
      }),
    );
  });

  it('swallows thumbnail render failures so document saves stay resilient', async () => {
    const breaks = useCases.recomputePagination(body, pageLayout, typography).breaks;
    const document = makeDocument();
    thumbnailGenerator.render.mockRejectedValue(new Error('Could not find Chrome'));

    await useCases.maybeRegenerateListThumbnail(document, body, breaks);

    expect(thumbnailStore.delete).toHaveBeenCalledWith(documentId);
    expect(thumbnailStore.put).not.toHaveBeenCalled();
    expect(document.listPreviewInputHash).toBeNull();
    expect(documentRepository.save).not.toHaveBeenCalled();
  });
});
