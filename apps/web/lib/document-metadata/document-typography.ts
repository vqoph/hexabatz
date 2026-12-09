import {
  DEFAULT_DOCUMENT_TYPOGRAPHY,
  DOCUMENT_TYPOGRAPHY_IDS,
  type DocumentTypographyId,
  resolveDocumentTypographyId,
} from 'ts-shared';

export { DOCUMENT_TYPOGRAPHY_IDS, DEFAULT_DOCUMENT_TYPOGRAPHY, resolveDocumentTypographyId };
export type { DocumentTypographyId };

export type DocumentTypographyCategory = 'serif' | 'sans' | 'mono';

export interface DocumentTypographyOption {
  id: DocumentTypographyId;
  displayName: string;
  category: DocumentTypographyCategory;
  /** CSS font-family stack for the editor body. */
  fontFamily: string;
}

const FALLBACKS: Record<DocumentTypographyCategory, string> = {
  serif: "Georgia, 'Times New Roman', Times, serif",
  sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
};

export const DOCUMENT_TYPOGRAPHY_OPTIONS: DocumentTypographyOption[] = [
  {
    id: 'literata',
    displayName: 'Literata',
    category: 'serif',
    fontFamily: `'Literata', ${FALLBACKS.serif}`,
  },
  {
    id: 'source-serif-4',
    displayName: 'Source Serif 4',
    category: 'serif',
    fontFamily: `'Source Serif 4', ${FALLBACKS.serif}`,
  },
  {
    id: 'libre-baskerville',
    displayName: 'Libre Baskerville',
    category: 'serif',
    fontFamily: `'Libre Baskerville', ${FALLBACKS.serif}`,
  },
  {
    id: 'inter',
    displayName: 'Inter',
    category: 'sans',
    fontFamily: `'Inter', ${FALLBACKS.sans}`,
  },
  {
    id: 'source-sans-3',
    displayName: 'Source Sans 3',
    category: 'sans',
    fontFamily: `'Source Sans 3', ${FALLBACKS.sans}`,
  },
  {
    id: 'jetbrains-mono',
    displayName: 'JetBrains Mono',
    category: 'mono',
    fontFamily: `'JetBrains Mono', ${FALLBACKS.mono}`,
  },
];

const BY_ID = Object.fromEntries(DOCUMENT_TYPOGRAPHY_OPTIONS.map((o) => [o.id, o])) as Record<
  DocumentTypographyId,
  DocumentTypographyOption
>;

export function resolveDocumentTypography(raw?: string | null): DocumentTypographyOption {
  return BY_ID[resolveDocumentTypographyId(raw)];
}

export function categoryLabel(category: DocumentTypographyCategory): string {
  switch (category) {
    case 'serif':
      return 'Serif';
    case 'sans':
      return 'Sans';
    case 'mono':
      return 'Mono';
  }
}
