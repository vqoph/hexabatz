/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readDocumentPagesLayout,
  writeDocumentPagesLayout,
} from '@/lib/document-display/document-pages-layout';

const KEYS = ['hexabatz:documentPagesLayout', 'hexabatz:public:documentPagesLayout'] as const;

describe('document-pages-layout', () => {
  beforeEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  afterEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  it('keeps editor and public pages layout independent', () => {
    writeDocumentPagesLayout('facing', 'editor');
    writeDocumentPagesLayout('single', 'public');

    expect(readDocumentPagesLayout('editor')).toBe('facing');
    expect(readDocumentPagesLayout('public')).toBe('single');
  });
});
