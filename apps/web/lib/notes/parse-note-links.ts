import { requireHexabatzCoreWasm, type ParsedNoteLink } from 'ts-shared';

/**
 * Extract all note: links from markdown with their 1-based line numbers.
 * SoT: hexabatz-core WASM (no TypeScript algo fallback).
 */
export function parseNoteLinks(markdown: string): ParsedNoteLink[] {
  return requireHexabatzCoreWasm().parseNoteLinks(markdown);
}
