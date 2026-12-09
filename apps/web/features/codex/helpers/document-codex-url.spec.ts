import { describe, expect, it } from 'vitest';
import {
  documentCodexPath,
  documentPath,
  isCodexFullQuery,
  isDocumentCodexPath,
} from './document-codex-url';

describe('document-codex-url', () => {
  const id = 'c634185a-20fa-40f4-a785-c93bddcb3aaa';

  it('builds document and codex paths', () => {
    expect(documentPath(id)).toBe(`/documents/${id}`);
    expect(documentCodexPath(id)).toBe(`/documents/${id}/codex`);
    expect(documentCodexPath(id, { full: true })).toBe(`/documents/${id}/codex?full=1`);
  });

  it('detects the codex path', () => {
    expect(isDocumentCodexPath(`/documents/${id}/codex`, id)).toBe(true);
    expect(isDocumentCodexPath(`/documents/${id}/codex/`, id)).toBe(true);
    expect(isDocumentCodexPath(`/documents/${id}`, id)).toBe(false);
    expect(isDocumentCodexPath(`/documents/other/codex`, id)).toBe(false);
  });

  it('detects full=1', () => {
    expect(isCodexFullQuery(new URLSearchParams('full=1'))).toBe(true);
    expect(isCodexFullQuery(new URLSearchParams('full=0'))).toBe(false);
    expect(isCodexFullQuery(new URLSearchParams(''))).toBe(false);
  });
});
