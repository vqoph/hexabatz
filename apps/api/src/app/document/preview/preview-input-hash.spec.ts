import { computePreviewInputHash } from './preview-input-hash';

describe('computePreviewInputHash', () => {
  it('is stable for the same inputs', () => {
    const body = '# Hello\n\nWorld.';
    const pageLayout = { preset: 'pocket' as const };
    const typography = 'literata' as const;
    const breaks = [{ pos: 10, trailingSpacePx: 0 }];
    const a = computePreviewInputHash(body, pageLayout, typography, breaks);
    const b = computePreviewInputHash(body, pageLayout, typography, breaks);
    expect(a).toEqual(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  it('includes first break position in the hash', () => {
    const body = '# Hello\n\nWorld.';
    const pageLayout = { preset: 'pocket' as const };
    const typography = 'literata' as const;
    const withBreak = computePreviewInputHash(body, pageLayout, typography, [
      { pos: 5, trailingSpacePx: 0 },
    ]);
    const withoutBreak = computePreviewInputHash(body, pageLayout, typography, []);
    expect(withBreak).not.toEqual(withoutBreak);
  });

  describe('publication documentType', () => {
    const pageLayout = { preset: 'pocket' as const };
    const typography = 'literata' as const;
    const body = '# Chapter 1\n\nLong body text.';

    it('changes when title or author changes for publication', () => {
      const base = computePreviewInputHash(body, pageLayout, typography, [], {
        documentType: 'publication',
        title: 'Original Title',
        author: 'Jane Doe',
      });
      const changedTitle = computePreviewInputHash(body, pageLayout, typography, [], {
        documentType: 'publication',
        title: 'New Title',
        author: 'Jane Doe',
      });
      const changedAuthor = computePreviewInputHash(body, pageLayout, typography, [], {
        documentType: 'publication',
        title: 'Original Title',
        author: 'John Smith',
      });

      expect(base).not.toEqual(changedTitle);
      expect(base).not.toEqual(changedAuthor);
    });

    it('does not change when body text changes for publication (cover is invariant)', () => {
      const hashA = computePreviewInputHash(body, pageLayout, typography, [], {
        documentType: 'publication',
        title: 'Book Title',
        author: 'Author',
      });
      const hashB = computePreviewInputHash(
        `${body}\n\nAppended words.`,
        pageLayout,
        typography,
        [],
        {
          documentType: 'publication',
          title: 'Book Title',
          author: 'Author',
        },
      );

      expect(hashA).toEqual(hashB);
    });

    it('changes when documentType switches between plain and publication', () => {
      const pubHash = computePreviewInputHash(body, pageLayout, typography, [], {
        documentType: 'publication',
        title: 'Book Title',
        author: 'Author',
      });
      const plainHash = computePreviewInputHash(body, pageLayout, typography, [], {
        documentType: 'plain',
        title: 'Book Title',
        author: 'Author',
      });

      expect(pubHash).not.toEqual(plainHash);
    });
  });
});
