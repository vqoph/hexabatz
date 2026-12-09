import { test, expect } from '@playwright/test';
import { loadFixtures, resetFixtures, E2E_API_URL } from '../helpers/fixtures';
import { loginViaApi } from '../helpers/auth';
import { WRITER_USER } from '../helpers/users';

test.describe('API fixtures + auth', () => {
  test('loads document fixtures and authenticates', async ({ request }) => {
    const fixtures = await loadFixtures(request, {
      reset: true,
      users: [WRITER_USER],
      documents: [
        {
          userEmail: WRITER_USER.email,
          title: 'Fixture Novel',
          author: WRITER_USER.name,
          language: 'fr',
          body: '# Opening\n\n<!-- section: chapter title="Chapter One" -->\n\nHello.\n',
        },
      ],
    });

    expect(fixtures.users).toHaveLength(1);
    expect(fixtures.documents).toHaveLength(1);
    expect(fixtures.documents[0]?.title).toBe('Fixture Novel');

    const tokens = await loginViaApi(request, WRITER_USER.email, WRITER_USER.password);
    expect(tokens.accessToken).toBeTruthy();

    const documentId = fixtures.documents[0]?.id;
    expect(documentId).toBeTruthy();

    // JWT carries document membership used by CASL
    const payloadJson = Buffer.from(tokens.accessToken.split('.')[1] ?? '', 'base64url').toString(
      'utf8',
    );
    const jwtPayload = JSON.parse(payloadJson) as {
      rolesByDocumentId?: Record<string, string>;
    };
    expect(jwtPayload.rolesByDocumentId?.[documentId!]).toBe('owner');

    const documentsResponse = await request.get(`${E2E_API_URL}/api/documents`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    expect(documentsResponse.ok()).toBeTruthy();
    const documents = await documentsResponse.json();
    expect(documents).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: 'Fixture Novel' })]),
    );

    const documentResponse = await request.get(`${E2E_API_URL}/api/documents/${documentId}`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    expect(documentResponse.ok()).toBeTruthy();
    const document = await documentResponse.json();
    expect(document).toEqual(
      expect.objectContaining({
        id: documentId,
        title: 'Fixture Novel',
        body: expect.stringContaining('<!-- section: chapter title="Chapter One" -->'),
      }),
    );
  });

  test('reset clears seeded data', async ({ request }) => {
    await loadFixtures(request, {
      reset: true,
      users: [
        {
          email: 'temp@hexabatz.com',
          password: 'password123',
        },
      ],
      documents: [
        {
          userEmail: 'temp@hexabatz.com',
          title: 'Temp Doc',
          body: 'temporary body',
        },
      ],
    });

    await resetFixtures(request);

    const loginResponse = await request.post(`${E2E_API_URL}/api/auth/login`, {
      data: {
        email: 'temp@hexabatz.com',
        password: 'password123',
      },
    });
    expect(loginResponse.status()).toBeGreaterThanOrEqual(400);
  });
});
