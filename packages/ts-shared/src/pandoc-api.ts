/**
 * Pandoc subset wire helpers over hexabatz-core WASM.
 *
 * SoT: `packages/core/src/markdown_subset/pandoc/`. No TypeScript algorithm
 * fallback — callers must load WASM first (`requireHexabatzCoreWasm`).
 */

import { requireHexabatzCoreWasm } from './wasm/core-api';

export type PandocDelimitedMatch = {
  raw: string;
  text: string;
};

export type PandocCitationMatch = {
  raw: string;
  key: string;
  locator?: string;
};

function parseDelimited(json: string): PandocDelimitedMatch | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Partial<PandocDelimitedMatch>;
    if (typeof parsed.raw === 'string' && typeof parsed.text === 'string') {
      return { raw: parsed.raw, text: parsed.text };
    }
  } catch {
    /* ignore malformed core payloads */
  }
  return null;
}

function parseCitation(json: string): PandocCitationMatch | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Partial<PandocCitationMatch>;
    if (typeof parsed.raw === 'string' && typeof parsed.key === 'string') {
      return {
        raw: parsed.raw,
        key: parsed.key,
        locator: typeof parsed.locator === 'string' ? parsed.locator : undefined,
      };
    }
  } catch {
    /* ignore malformed core payloads */
  }
  return null;
}

function core() {
  return requireHexabatzCoreWasm();
}

export function matchStrikethroughPrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchStrikethroughPrefixJson(src));
}

export function matchSubscriptPrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchSubscriptPrefixJson(src));
}

export function matchSuperscriptPrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchSuperscriptPrefixJson(src));
}

export function matchSmallcapsPrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchSmallcapsPrefixJson(src));
}

export function matchUnderlineSpanPrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchUnderlineSpanPrefixJson(src));
}

export function matchMathInlinePrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchMathInlinePrefixJson(src));
}

export function matchMathBlockPrefix(src: string): PandocDelimitedMatch | null {
  return parseDelimited(core().matchMathBlockPrefixJson(src));
}

export function matchCitationPrefix(src: string): PandocCitationMatch | null {
  return parseCitation(core().matchCitationPrefixJson(src));
}

/** UTF-16 code-unit index of the next Pandoc inline opener, or -1. */
export function pandocInlineStart(src: string, kind: string): number {
  return core().pandocInlineStart(src, kind);
}

export function emitStrikethrough(text: string): string {
  return core().emitStrikethrough(text);
}

export function emitSubscript(text: string): string {
  return core().emitSubscript(text);
}

export function emitSuperscript(text: string): string {
  return core().emitSuperscript(text);
}

export function emitSmallcaps(text: string): string {
  return core().emitSmallcaps(text);
}

export function emitUnderlineSpan(text: string): string {
  return core().emitUnderlineSpan(text);
}

export function emitMathInline(latex: string): string {
  return core().emitMathInline(latex);
}

export function emitMathBlock(latex: string): string {
  return core().emitMathBlock(latex);
}

export function emitCitation(key: string, locator?: string | null): string {
  return core().emitCitation(key, locator ?? undefined);
}
