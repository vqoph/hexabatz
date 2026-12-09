#!/usr/bin/env node
/**
 * Generate per-family advance metrics JSON from OFL regular TTFs.
 *
 * Output schema (camelCase, matches packages/core FontAdvanceMetrics):
 *   { id, unitsPerEm, advances: { "<char>": advance }, fallbackAdvance }
 * Keys are single Unicode characters (JSON strings), not decimal codepoints —
 * TableMeasurer looks up via `char` / UTF-8.
 *
 * Advances are in font units. Runtime width ≈ sum(advances) / unitsPerEm * sizePx
 * (no kerning / shaping in V1). Missing codepoints use fallbackAdvance.
 *
 * Usage (from repo root): npm run generate:font-metrics
 */

import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const fontkit = require('fontkit');

const __dirname = dirname(fileURLToPath(import.meta.url));
const packageRoot = join(__dirname, '..');
const fontsDir = join(packageRoot, 'fonts');
const metricsDir = join(packageRoot, 'metrics');

/** Stable typography ids ↔ regular face files (must match document typography). */
const FONT_FILE_BY_ID = {
  literata: 'literata-400-normal.ttf',
  'source-serif-4': 'source-serif-4-400-normal.ttf',
  'libre-baskerville': 'libre-baskerville-400-normal.ttf',
  inter: 'inter-400-normal.ttf',
  'source-sans-3': 'source-sans-3-400-normal.ttf',
  'jetbrains-mono': 'jetbrains-mono-400-normal.ttf',
};

/**
 * Latin + punctuation ranges only — not the full Unicode cmap.
 * Fonts here are already Latin-subset; this keeps the dict bounded if a wider
 * face is dropped in later.
 */
function includeCodepoint(cp) {
  if (cp >= 0x20 && cp <= 0x7e) return true; // Basic Latin printable
  if (cp >= 0xa0 && cp <= 0x24f) return true; // Latin-1 + Extended-A/B
  if (cp >= 0x1e00 && cp <= 0x1eff) return true; // Latin Extended Additional
  if (cp >= 0x2000 && cp <= 0x206f) return true; // General Punctuation
  if (cp >= 0x20a0 && cp <= 0x20cf) return true; // Currency Symbols
  if (cp >= 0x2100 && cp <= 0x214f) return true; // Letterlike (™, …)
  if (cp >= 0x2c60 && cp <= 0x2c7f) return true; // Latin Extended-C
  if (cp >= 0xa720 && cp <= 0xa7ff) return true; // Latin Extended-D
  return false;
}

function isAsciiLetter(cp) {
  return (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a);
}

function generateForId(id, fileName) {
  const fontPath = join(fontsDir, fileName);
  const font = fontkit.openSync(fontPath);
  const unitsPerEm = font.unitsPerEm;
  /** @type {Record<string, number>} */
  const advances = {};
  const letterAdvances = [];

  for (const cp of font.characterSet) {
    if (!includeCodepoint(cp)) continue;
    const glyph = font.glyphForCodePoint(cp);
    const advance = glyph.advanceWidth;
    if (typeof advance !== 'number' || !Number.isFinite(advance)) continue;
    advances[String.fromCodePoint(cp)] = advance;
    if (isAsciiLetter(cp)) letterAdvances.push(advance);
  }

  if (Object.keys(advances).length === 0) {
    throw new Error(`${id}: no advances extracted from ${fileName}`);
  }

  const fallbackAdvance =
    letterAdvances.length > 0
      ? Math.round(
          letterAdvances.reduce((sum, w) => sum + w, 0) / letterAdvances.length,
        )
      : Math.round(unitsPerEm * 0.5);

  return {
    id,
    unitsPerEm,
    advances,
    fallbackAdvance,
  };
}

function main() {
  mkdirSync(metricsDir, { recursive: true });

  const expectedFiles = new Set(Object.values(FONT_FILE_BY_ID));
  const present = new Set(readdirSync(fontsDir).filter((f) => f.endsWith('.ttf')));
  for (const file of expectedFiles) {
    if (!present.has(file)) {
      throw new Error(`Missing font file: fonts/${file}`);
    }
  }

  for (const [id, fileName] of Object.entries(FONT_FILE_BY_ID)) {
    const metrics = generateForId(id, fileName);
    const outPath = join(metricsDir, `${id}.json`);
    writeFileSync(outPath, `${JSON.stringify(metrics, null, 2)}\n`, 'utf8');
    const count = Object.keys(metrics.advances).length;
    console.log(
      `wrote metrics/${id}.json (${count} codepoints, unitsPerEm=${metrics.unitsPerEm}, fallbackAdvance=${metrics.fallbackAdvance})`,
    );
  }
}

main();
