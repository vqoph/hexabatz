import type { DocumentResponseDto } from '@/store/api/generated';
import type { User } from '@/store/slices/user.slice';

const now = '2026-01-15T10:00:00.000Z';

/** Sample authenticated user for App Chrome / Domain stories. */
export const mockUser: User = {
  id: 'user-1',
  email: 'writer@hexabatz.com',
  name: 'Ada Writer',
};

const sampleBody = `# Arrival

The fog rolled in before dawn with a cited note [1](note:n1).

<!-- section: chapter title="The Letter" -->

She kept the envelope unopened on the kitchen table.
`;

/** Sample document fixtures for DocumentList / DocumentSidebar stories. */
export const mockDocuments: DocumentResponseDto[] = [
  {
    id: 'document-1',
    title: 'The Silent Harbor',
    path: 'documents/document-1',
    revision: 3,
    author: 'Ada Writer',
    language: 'en',
    typography: 'literata',
    documentType: 'publication',
    pageLayout: { preset: 'pocket' },
    pageCount: 1,
    bodyExcerpt: 'The fog rolled in before dawn.',
    hasListThumbnail: false,
    body: sampleBody,
    notes: [
      {
        id: 'n1',
        body: 'Check lighthouse timeline.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    lastOpen: now,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'document-2',
    title: 'Night Orchard',
    path: 'documents/document-2',
    revision: 1,
    author: 'Ada Writer',
    language: 'fr',
    typography: 'inter',
    documentType: 'poem',
    pageLayout: { preset: 'pocket' },
    pageCount: 1,
    bodyExcerpt: 'Short lyric poems about seasons.',
    hasListThumbnail: false,
    body: '# Night\n\nQuiet orchard rows.\n',
    notes: [],
    lastOpen: now,
    createdAt: now,
    updatedAt: now,
  },
] as DocumentResponseDto[];
