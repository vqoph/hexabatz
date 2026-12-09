/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readDocumentScrollWidth,
  writeDocumentScrollWidth,
} from '@/lib/document-display/document-scroll-width';

const KEYS = ['hexabatz:documentScrollWidth', 'hexabatz:public:documentScrollWidth'] as const;

describe('document-scroll-width', () => {
  beforeEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  afterEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  it('keeps editor and public scroll width independent', () => {
    writeDocumentScrollWidth('page', 'editor');
    writeDocumentScrollWidth('comfort', 'public');

    expect(readDocumentScrollWidth('editor')).toBe('page');
    expect(readDocumentScrollWidth('public')).toBe('comfort');
  });
});
