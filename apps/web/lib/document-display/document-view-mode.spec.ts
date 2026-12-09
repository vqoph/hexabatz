/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readDocumentViewMode,
  writeDocumentViewMode,
} from '@/lib/document-display/document-view-mode';

const KEYS = ['hexabatz:documentViewMode', 'hexabatz:public:documentViewMode'] as const;

describe('document-view-mode', () => {
  beforeEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  afterEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  it('keeps editor and public view modes independent', () => {
    writeDocumentViewMode('pages', 'editor');
    writeDocumentViewMode('scroll', 'public');

    expect(readDocumentViewMode('editor')).toBe('pages');
    expect(readDocumentViewMode('public')).toBe('scroll');
  });

  it('defaults surface to editor for backward compatibility', () => {
    writeDocumentViewMode('pages');
    expect(readDocumentViewMode()).toBe('pages');
    expect(readDocumentViewMode('public')).toBe('scroll');
  });
});
