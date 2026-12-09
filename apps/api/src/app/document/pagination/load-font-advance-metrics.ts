import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  attachCodeFontMetrics,
  resolveDocumentTypographyId,
  type DocumentTypographyId,
  type FontAdvanceMetrics,
} from 'ts-shared';

const nodeRequire = createRequire(__filename);
const sharedAssetsRoot = dirname(nodeRequire.resolve('shared-assets/package.json'));

const cache = new Map<DocumentTypographyId, FontAdvanceMetrics>();

/**
 * Load committed advance metrics for a document typography id from
 * `packages/shared-assets/metrics/<id>.json` (Node / Nest).
 */
export function loadFontAdvanceMetrics(
  typographyId?: DocumentTypographyId | string | null,
): FontAdvanceMetrics {
  const id = resolveDocumentTypographyId(typographyId);
  const cached = cache.get(id);
  if (cached) return cached;

  const path = join(sharedAssetsRoot, 'metrics', `${id}.json`);
  const body = JSON.parse(readFileSync(path, 'utf8')) as FontAdvanceMetrics;
  const codePath = join(sharedAssetsRoot, 'metrics', 'jetbrains-mono.json');
  const code = JSON.parse(readFileSync(codePath, 'utf8')) as FontAdvanceMetrics;
  const raw = attachCodeFontMetrics(body, code);
  cache.set(id, raw);
  return raw;
}
