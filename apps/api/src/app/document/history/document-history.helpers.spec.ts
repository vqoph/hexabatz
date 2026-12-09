import { createHash } from 'crypto';
import type { CodexFile, DocumentNoteRecord } from 'ts-shared';
import {
  buildPlainEnvelope,
  canonicalizeEnvelope,
  createCheckpointMeta,
  emptyHistoryIndex,
  hashEnvelope,
  kindFromCheckpointMode,
} from './document-history.helpers';
import type { DocumentHistoryEnvelope } from '../types/document-history.types';

const sampleNotes: DocumentNoteRecord[] = [
  {
    id: 'note-1',
    body: 'A note',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-02T00:00:00.000Z',
  },
];

const sampleCodex: CodexFile = {
  cards: [
    {
      id: 'c1',
      title: 'Card',
      body: 'Lore',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
  ],
  relations: [],
};

const sampleEnvelope: DocumentHistoryEnvelope = {
  schemaVersion: 1,
  payloadEncoding: 'utf8-plain',
  body: 'Hello world',
  notes: sampleNotes,
  codex: sampleCodex,
};

describe('canonicalizeEnvelope', () => {
  it('serializes with a stable key order and no pretty-print', () => {
    expect(canonicalizeEnvelope(sampleEnvelope)).toBe(
      JSON.stringify({
        schemaVersion: 1,
        payloadEncoding: 'utf8-plain',
        body: 'Hello world',
        notes: sampleNotes,
        codex: sampleCodex,
      }),
    );
  });

  it('omits codex and biblio from the canonical form when absent (legacy envelopes)', () => {
    const legacy: DocumentHistoryEnvelope = {
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'Hello world',
      notes: sampleNotes,
    };
    expect(canonicalizeEnvelope(legacy)).toBe(
      JSON.stringify({
        schemaVersion: 1,
        payloadEncoding: 'utf8-plain',
        body: 'Hello world',
        notes: sampleNotes,
      }),
    );
  });

  it('ignores extra own enumerable properties on the envelope object', () => {
    const withExtra = {
      ...sampleEnvelope,
      unexpected: 'ignored',
    } as DocumentHistoryEnvelope & { unexpected: string };

    expect(canonicalizeEnvelope(withExtra)).toBe(canonicalizeEnvelope(sampleEnvelope));
  });
});

describe('hashEnvelope', () => {
  it('returns the sha256 hex digest of the canonical JSON', () => {
    const expected = createHash('sha256')
      .update(canonicalizeEnvelope(sampleEnvelope), 'utf8')
      .digest('hex');

    expect(hashEnvelope(sampleEnvelope)).toBe(expected);
    expect(hashEnvelope(sampleEnvelope)).toMatch(/^[a-f0-9]{64}$/);
  });

  it('changes when body content changes', () => {
    const other = buildPlainEnvelope('Different body', sampleNotes, sampleCodex);
    expect(hashEnvelope(other)).not.toBe(hashEnvelope(sampleEnvelope));
  });

  it('changes when only codex content changes', () => {
    const other = buildPlainEnvelope('Hello world', sampleNotes, {
      cards: [],
      relations: [],
    });
    expect(hashEnvelope(other)).not.toBe(hashEnvelope(sampleEnvelope));
  });
});

describe('buildPlainEnvelope', () => {
  it('builds a utf8-plain schemaVersion 1 envelope including codex and biblio', () => {
    expect(buildPlainEnvelope('body text', sampleNotes, sampleCodex)).toEqual({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'body text',
      notes: sampleNotes,
      codex: sampleCodex,
      biblio: [],
    });
  });

  it('preserves empty notes, empty codex, and empty biblio', () => {
    expect(buildPlainEnvelope('', [], { cards: [], relations: [] })).toEqual({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: '',
      notes: [],
      codex: { cards: [], relations: [] },
      biblio: [],
    });
  });

  it('includes an explicit biblio array', () => {
    const biblio = [{ id: 'smith2020', type: 'book', title: 'Margins' }];
    expect(buildPlainEnvelope('body', sampleNotes, sampleCodex, biblio)).toEqual({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'body',
      notes: sampleNotes,
      codex: sampleCodex,
      biblio,
    });
  });
});

describe('kindFromCheckpointMode', () => {
  it('maps manual to manual', () => {
    expect(kindFromCheckpointMode('manual')).toBe('manual');
  });

  it('maps auto to auto', () => {
    expect(kindFromCheckpointMode('auto')).toBe('auto');
  });

  it('maps skip to auto (non-manual modes)', () => {
    expect(kindFromCheckpointMode('skip')).toBe('auto');
  });
});

describe('createCheckpointMeta', () => {
  it('fills id, createdAt, and labelKey from kind', () => {
    const before = Date.now();
    const meta = createCheckpointMeta({
      revision: 7,
      kind: 'manual',
      contentHash: 'abc',
      byteLength: 42,
      createdByUserId: 'user-1',
      parentCheckpointId: 'parent-1',
    });
    const after = Date.now();

    expect(meta.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(meta.revision).toBe(7);
    expect(meta.kind).toBe('manual');
    expect(meta.labelKey).toBe('manual');
    expect(meta.contentHash).toBe('abc');
    expect(meta.byteLength).toBe(42);
    expect(meta.createdByUserId).toBe('user-1');
    expect(meta.parentCheckpointId).toBe('parent-1');
    expect(Date.parse(meta.createdAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(meta.createdAt)).toBeLessThanOrEqual(after);
  });

  it('uses an explicit createdAt when provided', () => {
    const createdAt = '2020-06-15T12:00:00.000Z';
    const meta = createCheckpointMeta({
      revision: 1,
      kind: 'auto',
      contentHash: 'hash',
      byteLength: 0,
      createdAt,
    });

    expect(meta.createdAt).toBe(createdAt);
    expect(meta.labelKey).toBe('auto');
    expect(meta.createdByUserId).toBeUndefined();
    expect(meta.parentCheckpointId).toBeUndefined();
  });

  it('generates distinct ids on each call', () => {
    const input = {
      revision: 1,
      kind: 'restore' as const,
      contentHash: 'h',
      byteLength: 1,
      createdAt: '2020-01-01T00:00:00.000Z',
    };
    expect(createCheckpointMeta(input).id).not.toBe(createCheckpointMeta(input).id);
  });
});

describe('emptyHistoryIndex', () => {
  it('returns schemaVersion 1 with no checkpoints', () => {
    expect(emptyHistoryIndex()).toEqual({
      schemaVersion: 1,
      checkpoints: [],
    });
  });

  it('returns a fresh checkpoints array each call', () => {
    const a = emptyHistoryIndex();
    const b = emptyHistoryIndex();
    a.checkpoints.push(
      createCheckpointMeta({
        revision: 1,
        kind: 'auto',
        contentHash: 'x',
        byteLength: 0,
        createdAt: '2020-01-01T00:00:00.000Z',
      }),
    );
    expect(b.checkpoints).toHaveLength(0);
  });
});
