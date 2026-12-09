import * as fs from 'node:fs';
import * as path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import {
  assertRoundTrip,
  normalizeMarkdownForCompare,
  parseMarkdownJson,
  roundTripMarkdown,
} from './assertRoundTrip';

import { fixturePath } from 'fixtures';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

const fixturesDir = fixturePath('editor-roundtrip');

const fixtureFiles = [
  'minimal.md',
  'headings-lists.md',
  'links-quotes.md',
  'dialogue.md',
  'chapter-note.md',
  'mixed.md',
  // Pandoc-like pack (sup/sub/strike, spans, math, citations; mixed with notes)
  'pandoc-sup-sub-strike.md',
  'pandoc-spans.md',
  'pandoc-math.md',
  'pandoc-citations.md',
  'pandoc-mixed.md',
  'code.md',
];

describe('TipTap markdown round-trip', () => {
  it.each(fixtureFiles)('round-trips fixture %s', (name) => {
    const fullPath = path.join(fixturesDir, name);
    expect(fs.existsSync(fullPath), `missing fixture: ${name}`).toBe(true);
    assertRoundTrip(fs.readFileSync(fullPath, 'utf8'));
  });

  it('keeps ~~strike~~ before ~sub~ on the same line', () => {
    const line = 'keep ~~draft~~ and H~2~O apart';
    const out = roundTripMarkdown(line);
    expect(out).toContain('~~draft~~');
    expect(out).toContain('H~2~O');
    expect(out).not.toContain('H~~2~~O');
  });

  it('converts ASCII --- dialogue to an em dash', () => {
    expect(normalizeMarkdownForCompare(roundTripMarkdown('--- Who is there?'))).toBe(
      '— Who is there?',
    );
  });

  it('parses an em-dash line as a dialogue node', () => {
    const types = (parseMarkdownJson('— Who is there?').content ?? []).map((node) => node.type);
    expect(types).toContain('dialogue');
  });
});
