/**
 * Document type wire types + thin wrappers over hexabatz-core WASM.
 *
 * Capability matrix SoT: `packages/core/src/document_type/`.
 * Call sites keep importing these helpers; they require a loaded WASM module
 * (`requireHexabatzCoreWasm`) — no TypeScript matrix fallback.
 */

import { requireHexabatzCoreWasm } from './wasm/core-api';

/**
 * Document type determines available features:
 * - plain: basic markdown only, no notes, no chapters, scroll view only
 * - publication: full features including chapters, notes, headings, pages view
 * - poem: verse-focused, no headings/links/blockquotes; notes must be cited
 */
export type DocumentType = 'plain' | 'publication' | 'poem';

/**
 * Document metadata interface with type information.
 * This is the shared contract used across API and web.
 */
export interface DocumentMeta {
  id: string;
  title: string;
  revision: number;
  updatedAt: string;
  documentType: DocumentType;
  author?: string;
  language?: string;
  typography?: string;
  pageLayout?: unknown; // Avoid circular dependency; typed in page-layout.ts
  clientId?: string;
}

/** Can this document have chapter markers? Only publication. */
export function canDocumentHaveChapters(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHaveChapters(documentType);
}

/** Can this document have cited footnotes? Plain cannot. Lore lives in Codex. */
export function canDocumentHaveNotes(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHaveNotes(documentType);
}

/** Narrative Codex (publication only). */
export function canDocumentHaveCodex(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHaveCodex(documentType);
}

/** Can this document have heading markdown (# ## ###)? Poems cannot. */
export function canDocumentHaveHeadings(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHaveHeadings(documentType);
}

/** Can this document have link markdown [text](url)? Poems cannot. */
export function canDocumentHaveLinks(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHaveLinks(documentType);
}

/** Can this document have blockquote markdown (>)? Poems cannot. */
export function canDocumentHaveBlockquotes(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHaveBlockquotes(documentType);
}

/** Can this document be viewed in pages mode? Plain is scroll-only. */
export function canDocumentHavePagesView(documentType: DocumentType): boolean {
  return requireHexabatzCoreWasm().canDocumentHavePagesView(documentType);
}
