import { createRequire } from 'node:module';
import * as path from 'node:path';

const requireFromHere = createRequire(__filename);

/**
 * Absolute path to the markdown corpora directory (`packages/fixtures/corpus`).
 *
 * Public API: other packages should import this instead of hardcoding
 * `fixtures/` or `../../fixtures/...`.
 */
export const FIXTURES_DIR = (() => {
  try {
    return path.join(path.dirname(requireFromHere.resolve('fixtures/package.json')), 'corpus');
  } catch {
    return path.resolve(__dirname, '..', 'corpus');
  }
})();

/** Alias for callers that prefer camelCase. */
export const fixturesDir = FIXTURES_DIR;

export function fixturePath(...relativeSegments: string[]): string {
  return path.join(FIXTURES_DIR, ...relativeSegments);
}
