import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { describe, it } from 'node:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DEFAULT_FIXTURE_USER,
  DOCUMENT_HISTORY_FIXTURE,
  FIXTURES_DIR,
  fixturePath,
  listNamedFixtures,
  loadFixtures,
  normalizeFixtureName,
  readFixtureMeta,
  readNamedFixture,
  resolveFixtureUser,
  resolveFixtureUsers,
  seedNamedFixture,
  SECOND_FIXTURE_USER,
  stableFixtureId,
} from './index';

describe('fixtures package', () => {
  it('exports FIXTURES_DIR pointing at packages/fixtures/corpus', () => {
    assert.equal(path.basename(FIXTURES_DIR), 'corpus');
    assert.equal(path.basename(path.dirname(FIXTURES_DIR)), 'fixtures');
    assert.ok(fs.existsSync(path.join(FIXTURES_DIR, 'long-doc-500p.md')));
    assert.ok(fs.existsSync(path.join(FIXTURES_DIR, 'short-book-notes.md')));
    assert.ok(fs.existsSync(path.join(FIXTURES_DIR, 'document-history.md')));
  });

  it('lists seedable fixture names from top-level + pandoc stems', () => {
    const names = listNamedFixtures();
    assert.ok(names.includes('long-doc-500p'));
    assert.ok(names.includes('short-book-notes'));
    assert.ok(names.includes('document-history'));
    assert.ok(names.includes('doc-test-count-char'));
    assert.ok(names.includes('editor-roundtrip/pandoc-math'));
    assert.ok(names.includes('editor-roundtrip/pandoc-citations'));
    assert.ok(!names.includes('editor-roundtrip/minimal'));
  });

  it('reads document-history meta owner + second user for access tests', () => {
    const meta = readFixtureMeta(DOCUMENT_HISTORY_FIXTURE);
    assert.equal(meta.title, 'Document History Smoke');
    assert.deepEqual(meta.user, DEFAULT_FIXTURE_USER);
    assert.deepEqual(meta.users, [SECOND_FIXTURE_USER]);
    assert.deepEqual(resolveFixtureUser(DOCUMENT_HISTORY_FIXTURE), DEFAULT_FIXTURE_USER);
    assert.deepEqual(resolveFixtureUsers(DOCUMENT_HISTORY_FIXTURE), [
      DEFAULT_FIXTURE_USER,
      SECOND_FIXTURE_USER,
    ]);
    const fixture = readNamedFixture(DOCUMENT_HISTORY_FIXTURE);
    assert.match(fixture.body, /Harbor morning/);
  });

  it('reads a fixture by file stem including notes sidecar and meta', () => {
    const fixture = readNamedFixture('long-doc-500p');
    assert.equal(fixture.name, 'long-doc-500p');
    assert.equal(fixture.markdownPath, fixturePath('long-doc-500p.md'));
    assert.ok(fixture.body.length > 1000);
    assert.ok(fixture.notes.length > 0);
    assert.equal(fixture.title, 'Long doc perf (500p)');
    assert.equal(fixture.language, 'en');
    assert.equal(fixture.id, stableFixtureId('long-doc-500p'));
    assert.match(fixture.body, /\]\(note:[^)]+\)/);
  });

  it('normalizes .md / .notes.json / .biblio.json / .meta.json suffixes', () => {
    assert.equal(normalizeFixtureName('short-book-notes.md'), 'short-book-notes');
    assert.equal(normalizeFixtureName('short-book-notes.notes.json'), 'short-book-notes');
    assert.equal(normalizeFixtureName('short-book-notes.meta.json'), 'short-book-notes');
    assert.equal(
      normalizeFixtureName('editor-roundtrip/pandoc-citations.biblio.json'),
      'editor-roundtrip/pandoc-citations',
    );
  });

  it('reads pandoc fixtures including optional biblio sidecar', () => {
    const fixture = readNamedFixture('editor-roundtrip/pandoc-citations');
    assert.equal(fixture.name, 'editor-roundtrip/pandoc-citations');
    assert.ok(fixture.biblio.length >= 2);
    assert.equal(fixture.biblio[0]?.id, 'smith2020');
    assert.match(fixture.body, /\[@smith2020\]/);
  });

  it('fails with available names when the fixture is missing', () => {
    assert.throws(
      () => readNamedFixture('does-not-exist'),
      (error: Error) => {
        assert.match(error.message, /Unknown fixture "does-not-exist"/);
        assert.match(error.message, /long-doc-500p/);
        assert.match(error.message, /short-book-notes/);
        return true;
      },
    );
  });

  it('derives a stable UUID v5 from the file stem', () => {
    const a = stableFixtureId('long-doc-500p');
    const b = stableFixtureId('long-doc-500p');
    assert.equal(a, b);
    assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.notEqual(a, stableFixtureId('short-book-notes'));
  });

  it('seeds by filename via POST /api/test/fixtures (mocked HTTP)', async () => {
    const posts: Array<{ url: string; body: unknown }> = [];
    const post = mock.fn(async (url: string, body?: unknown) => {
      posts.push({ url, body });
      return {
        ok: true,
        status: 201,
        json: async () => ({
          users: [{ id: 'u1', email: 'writer@hexabatz.com' }],
          documents: [
            {
              id: stableFixtureId('short-book-notes'),
              title: 'The Harbor Ledger',
              userEmail: 'writer@hexabatz.com',
            },
          ],
        }),
        text: async () => '',
      };
    });

    const result = await seedNamedFixture('short-book-notes', {
      user: {
        email: 'writer@hexabatz.com',
        password: 'password123',
        name: 'Writer',
      },
      reset: true,
      post,
    });

    assert.equal(result.documentId, stableFixtureId('short-book-notes'));
    assert.equal(result.title, 'The Harbor Ledger');
    assert.equal(posts.length, 1);
    assert.match(String(posts[0]?.url), /\/api\/test\/fixtures$/);
    const payload = posts[0]?.body as {
      reset: boolean;
      documents: Array<{
        id: string;
        body: string;
        notes: unknown[];
        biblio: unknown[];
        title: string;
      }>;
    };
    assert.equal(payload.reset, true);
    assert.equal(payload.documents[0]?.title, 'The Harbor Ledger');
    assert.equal(payload.documents[0]?.id, stableFixtureId('short-book-notes'));
    assert.ok(payload.documents[0]!.body.length > 0);
    assert.ok(Array.isArray(payload.documents[0]?.notes));
    assert.ok((payload.documents[0]?.notes.length ?? 0) > 0);
    assert.ok(Array.isArray(payload.documents[0]?.biblio));
  });

  it('defaults reset to false when seeding', async () => {
    const posts: Array<{ body: unknown }> = [];
    const post = mock.fn(async (_url: string, body?: unknown) => {
      posts.push({ body });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          users: [{ id: 'u1', email: 'writer@hexabatz.com' }],
          documents: [
            {
              id: 'doc-1',
              title: 'The Harbor Ledger',
              userEmail: 'writer@hexabatz.com',
            },
          ],
        }),
        text: async () => '',
      };
    });
    await seedNamedFixture('short-book-notes', {
      user: { email: 'writer@hexabatz.com', password: 'password123' },
      post,
    });
    const payload = posts[0]?.body as { reset: boolean };
    assert.equal(payload.reset, false);
  });

  it('loadFixtures posts the payload to the test-fixtures endpoint', async () => {
    const post = mock.fn(async (_url: string, _body?: unknown) => ({
      ok: true,
      status: 201,
      json: async () => ({ users: [], documents: [] }),
      text: async () => '',
    }));
    await loadFixtures(
      { reset: false, users: [], documents: [] },
      { apiUrl: 'http://example.test:3001', post },
    );
    assert.equal(post.mock.callCount(), 1);
    const url = post.mock.calls[0]?.arguments[0];
    assert.equal(url, 'http://example.test:3001/api/test/fixtures');
  });
});
