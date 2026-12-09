/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readDocumentCanvasAlign,
  writeDocumentCanvasAlign,
} from '@/lib/document-display/document-canvas-align';

const KEYS = ['hexabatz:documentCanvasAlign', 'hexabatz:public:documentCanvasAlign'] as const;

describe('document-canvas-align', () => {
  beforeEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  afterEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  it('keeps editor and public canvas align independent', () => {
    writeDocumentCanvasAlign('left', 'editor');
    writeDocumentCanvasAlign('center', 'public');

    expect(readDocumentCanvasAlign('editor')).toBe('left');
    expect(readDocumentCanvasAlign('public')).toBe('center');
  });
});
