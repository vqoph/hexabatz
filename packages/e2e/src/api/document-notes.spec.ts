import { test, expect } from '@playwright/test';
import { loadFixtures, E2E_API_URL } from '../helpers/fixtures';
import { loginViaApi } from '../helpers/auth';
import { acquireDocumentLock, getDocument, putDocument } from '../helpers/documents-api';
import { WRITER_USER } from '../helpers/users';

const USER = WRITER_USER;

/** Publication documents only allow notes that appear as citations in the body. */
const CITED_NOTES = [
  {
    id: 'note-a',
    body: 'First note body',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'note-b',
    body: 'Second cited note',
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  },
];

const BODY_WITH_CITATIONS = 'See [1](note:note-a) here and [2](note:note-b) there.';

test.describe('Document notes API', () => {
  test('persists cited notes on PUT and preserves them when notes field is omitted', async ({
    request,
  }) => {
    const fixtures = await loadFixtures(request, {
      reset: true,
      users: [USER],
      documents: [
        {
          userEmail: USER.email,
          title: 'Notes Doc',
          body: 'Hello.',
        },
      ],
    });

    const documentId = fixtures.documents[0]!.id;
    const { accessToken } = await loginViaApi(request, USER.email, USER.password);

    const initial = await getDocument(request, accessToken, documentId);
    expect(initial.notes ?? []).toEqual([]);

    await acquireDocumentLock(request, accessToken, documentId);
    const withNotes = await putDocument(request, accessToken, documentId, initial.revision, {
      body: BODY_WITH_CITATIONS,
      notes: CITED_NOTES,
    });

    expect(withNotes.notes).toHaveLength(2);
    expect(withNotes.notes?.[0]).toEqual(
      expect.objectContaining({ id: 'note-a', body: 'First note body' }),
    );

    const reloaded = await getDocument(request, accessToken, documentId);
    expect(reloaded.notes).toHaveLength(2);
    expect(reloaded.body).toContain('[1](note:note-a)');

    await acquireDocumentLock(request, accessToken, documentId);
    const bodyOnly = await putDocument(request, accessToken, documentId, reloaded.revision, {
      body: 'Body updated without notes field, still [1](note:note-a) and [2](note:note-b).',
    });

    expect(bodyOnly.body).toBe(
      'Body updated without notes field, still [1](note:note-a) and [2](note:note-b).',
    );
    expect(bodyOnly.notes).toHaveLength(2);
    expect(bodyOnly.notes?.[1]).toEqual(
      expect.objectContaining({ id: 'note-b', body: 'Second cited note' }),
    );
  });

  test('duplicate copies body and notes into a new owned document', async ({ request }) => {
    const fixtures = await loadFixtures(request, {
      reset: true,
      users: [USER],
      documents: [
        {
          userEmail: USER.email,
          title: 'Source Novel',
          body: BODY_WITH_CITATIONS,
        },
      ],
    });

    const sourceId = fixtures.documents[0]!.id;
    const { accessToken } = await loginViaApi(request, USER.email, USER.password);

    const source = await getDocument(request, accessToken, sourceId);
    await acquireDocumentLock(request, accessToken, sourceId);
    await putDocument(request, accessToken, sourceId, source.revision, {
      body: BODY_WITH_CITATIONS,
      notes: CITED_NOTES,
    });

    const duplicateResponse = await request.post(
      `${E2E_API_URL}/api/documents/${sourceId}/duplicate`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(duplicateResponse.status()).toBe(201);

    const duplicatePayload = (await duplicateResponse.json()) as {
      document: {
        id: string;
        title: string;
        body: string;
        notes: Array<{ id: string; body: string }>;
      };
      accessToken: string;
    };

    expect(duplicatePayload.document.id).not.toBe(sourceId);
    expect(duplicatePayload.document.title).toBe('Source Novel (copy)');
    expect(duplicatePayload.document.body).toContain('[1](note:note-a)');
    expect(duplicatePayload.document.notes).toHaveLength(2);
    expect(duplicatePayload.document.notes[0]?.id).toBe('note-a');
    expect(duplicatePayload.accessToken).toBeTruthy();
  });
});
