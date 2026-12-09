import { test, expect } from '@playwright/test';
import {
  SHORT_BOOK_NOTES_FIXTURE,
  SHORT_BOOK_NOTES_FIXTURE_TITLE,
  seedNamedFixture,
  readNamedFixture,
} from 'fixtures';
import { E2E_API_URL } from '../helpers/fixtures';
import { loginViaApi } from '../helpers/auth';

const USER = {
  email: 'harbor@hexabatz.com',
  password: 'password123',
  name: 'Harbor Writer',
};

test.describe('Short book notes fixture', () => {
  test('seeds chapters and production notes.json records', async ({ request }) => {
    const seeded = await seedNamedFixture(SHORT_BOOK_NOTES_FIXTURE, {
      request,
      reset: true,
      user: USER,
    });
    const fixture = readNamedFixture(SHORT_BOOK_NOTES_FIXTURE);
    expect(fixture.notes.length).toBeGreaterThanOrEqual(60);

    const { accessToken } = await loginViaApi(request, USER.email, USER.password);
    const documentResponse = await request.get(
      `${E2E_API_URL}/api/documents/${seeded.documentId}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(documentResponse.ok()).toBeTruthy();
    const document = (await documentResponse.json()) as {
      title: string;
      body: string;
      notes: Array<{ id: string; body: string }>;
    };

    expect(document.title).toBe(SHORT_BOOK_NOTES_FIXTURE_TITLE);
    expect(document.body).toMatch(/<!--\s*section:\s*chapter\s+title="Prologue"\s*-->/);
    expect(document.body).toMatch(/\[1\]\(note:harbor-note-001\)/);
    expect(document.body).not.toMatch(/\[\^[^\]]+\]/);
    expect(document.body).not.toMatch(/<sup\b/i);
    expect(document.notes.length).toBe(fixture.notes.length);
    expect(document.notes[0]?.id).toBe('harbor-note-001');
    expect(document.notes[0]?.body.length).toBeGreaterThan(10);
  });
});
