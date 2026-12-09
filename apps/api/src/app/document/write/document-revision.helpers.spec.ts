import { ConflictException } from '@nestjs/common';
import type { Document } from '@/domain/entities/document.entity';
import { assertExpectedRevision } from './document-revision.helpers';

function makeDocument(overrides: Partial<Document> = {}): Document {
  return {
    id: 'doc-1',
    revision: 7,
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    ...overrides,
  } as Document;
}

function catchConflict(run: () => void): ConflictException {
  try {
    run();
  } catch (error) {
    if (error instanceof ConflictException) return error;
    throw error;
  }
  throw new Error('Expected a ConflictException, nothing was thrown');
}

describe('assertExpectedRevision', () => {
  it('does nothing when the client revision matches', () => {
    expect(() => assertExpectedRevision(makeDocument(), 7)).not.toThrow();
  });

  it('throws a 409 with the server snapshot info when the client is stale', () => {
    const error = catchConflict(() => assertExpectedRevision(makeDocument(), 6));

    expect(error.getResponse()).toEqual({
      message: 'Document revision conflict',
      serverRevision: 7,
      serverUpdatedAt: '2024-01-01T00:00:00.000Z',
      snapshotUrl: '/documents/doc-1/raw',
    });
  });

  it('stringifies updatedAt when the row holds a non-Date value', () => {
    const document = makeDocument({ updatedAt: '2024-02-02' as unknown as Date });
    const error = catchConflict(() => assertExpectedRevision(document, 1));

    expect(error.getResponse()).toEqual(expect.objectContaining({ serverUpdatedAt: '2024-02-02' }));
  });
});
