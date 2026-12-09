import { describe, expect, it } from 'vitest';
import { revisionFromResponseHeaders } from './document-revision';

describe('revisionFromResponseHeaders', () => {
  it('prefers X-Document-Revision then ETag', () => {
    expect(revisionFromResponseHeaders(null)).toBeNull();
    expect(
      revisionFromResponseHeaders({
        get: (name) => (name === 'X-Document-Revision' ? '17' : null),
      }),
    ).toBe(17);
    expect(
      revisionFromResponseHeaders({
        get: (name) => (name === 'ETag' ? '"42"' : null),
      }),
    ).toBe(42);
    expect(
      revisionFromResponseHeaders({
        get: (name) => {
          if (name === 'X-Document-Revision') return '9';
          if (name === 'ETag') return '"1"';
          return null;
        },
      }),
    ).toBe(9);
    expect(
      revisionFromResponseHeaders({
        get: () => 'not-a-number',
      }),
    ).toBeNull();
  });
});
