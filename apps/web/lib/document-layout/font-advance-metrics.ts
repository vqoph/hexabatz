import {
  attachCodeFontMetrics,
  resolveDocumentTypographyId,
  type DocumentTypographyId,
  type FontAdvanceMetrics,
} from 'ts-shared';
import inter from 'shared-assets/metrics/inter.json';
import jetbrainsMono from 'shared-assets/metrics/jetbrains-mono.json';
import libreBaskerville from 'shared-assets/metrics/libre-baskerville.json';
import literata from 'shared-assets/metrics/literata.json';
import sourceSans3 from 'shared-assets/metrics/source-sans-3.json';
import sourceSerif4 from 'shared-assets/metrics/source-serif-4.json';

/**
 * Static import map — bundlers cannot `fs.read` shared-assets; package exports
 * expose `metrics/<id>.json` for this purpose.
 */
const METRICS_BY_ID: Record<DocumentTypographyId, FontAdvanceMetrics> = {
  literata: literata as FontAdvanceMetrics,
  'source-serif-4': sourceSerif4 as FontAdvanceMetrics,
  'libre-baskerville': libreBaskerville as FontAdvanceMetrics,
  inter: inter as FontAdvanceMetrics,
  'source-sans-3': sourceSans3 as FontAdvanceMetrics,
  'jetbrains-mono': jetbrainsMono as FontAdvanceMetrics,
};

/**
 * Resolve committed advance metrics for a document typography id (web / Vitest).
 */
export function loadFontAdvanceMetrics(
  typographyId?: DocumentTypographyId | string | null,
): FontAdvanceMetrics {
  const id = resolveDocumentTypographyId(typographyId);
  const body = METRICS_BY_ID[id];
  return attachCodeFontMetrics(body, jetbrainsMono as FontAdvanceMetrics);
}
