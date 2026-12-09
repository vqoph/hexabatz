import { requireHexabatzCoreWasm, type DocumentPageLayout } from 'ts-shared';

/** Resolve API / DTO page layout JSON into a typed {@link DocumentPageLayout}. */
export function pageLayoutFromApi(raw: unknown): DocumentPageLayout {
  return requireHexabatzCoreWasm().resolveDocumentPageLayout(raw);
}
