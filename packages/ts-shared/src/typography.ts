/**
 * Stable OFL family ids for per-document editor typography.
 * Keep in sync with iOS `DocumentTypography` raw values
 * (`apps/ios/Sources/Hexabatz/Theme/DocumentTypography.swift`)
 * and `packages/core` typography allowlist.
 */
export const DOCUMENT_TYPOGRAPHY_IDS = [
  'literata',
  'source-serif-4',
  'libre-baskerville',
  'inter',
  'source-sans-3',
  'jetbrains-mono',
] as const;

export type DocumentTypographyId = (typeof DOCUMENT_TYPOGRAPHY_IDS)[number];

export const DEFAULT_DOCUMENT_TYPOGRAPHY: DocumentTypographyId = 'literata';

export type TypographyLocale = 'fr' | 'en';

export function isDocumentTypographyId(
  value: string | null | undefined,
): value is DocumentTypographyId {
  return (
    typeof value === 'string' && (DOCUMENT_TYPOGRAPHY_IDS as readonly string[]).includes(value)
  );
}

/** Wire allowlist coerce for Nest DTOs / UI — mirrors core resolve. */
export function resolveDocumentTypographyId(raw?: string | null): DocumentTypographyId {
  if (raw && isDocumentTypographyId(raw)) {
    return raw;
  }
  return DEFAULT_DOCUMENT_TYPOGRAPHY;
}
