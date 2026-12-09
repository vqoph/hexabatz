import type { FixtureMember, FixtureUser, LoadFixturesResult, UserRole } from 'ts-shared';
import { readFixtureMeta, readNamedFixture } from './catalog';
import { loadFixtures, type FixtureHttpOptions, type PlaywrightFixtureRequest } from './http';
import { DEFAULT_FIXTURE_USER } from './users';

export type SeedFixtureOptions = FixtureHttpOptions & {
  /** Defaults to `{stem}.meta.json` `user`, then `DEFAULT_FIXTURE_USER`. */
  user?: FixtureUser;
  /** Extra users to seed (defaults to meta `users`). */
  users?: FixtureUser[];
  reset?: boolean;
  title?: string;
  language?: string;
};

function normalizeFixtureUser(user: FixtureUser): FixtureUser | null {
  if (
    typeof user.email !== 'string' ||
    !user.email.trim() ||
    typeof user.password !== 'string' ||
    user.password.length === 0
  ) {
    return null;
  }
  const resolved: FixtureUser = {
    email: user.email.trim(),
    password: user.password,
  };
  if (typeof user.name === 'string' && user.name.trim()) {
    resolved.name = user.name.trim();
  }
  if (typeof user.id === 'string' && user.id.trim()) {
    resolved.id = user.id.trim();
  }
  return resolved;
}

export function resolveFixtureUser(name: string, user?: FixtureUser): FixtureUser {
  if (user) {
    return normalizeFixtureUser(user) ?? DEFAULT_FIXTURE_USER;
  }
  const metaUser = readFixtureMeta(name).user;
  if (metaUser) {
    const resolved = normalizeFixtureUser(metaUser);
    if (resolved) return resolved;
  }
  return DEFAULT_FIXTURE_USER;
}

/** Owner first, then extra meta/options users (deduped by email). */
export function resolveFixtureUsers(
  name: string,
  options?: { user?: FixtureUser; users?: FixtureUser[] },
): FixtureUser[] {
  const owner = resolveFixtureUser(name, options?.user);
  const extras = options?.users ?? readFixtureMeta(name).users ?? [];
  const byEmail = new Map<string, FixtureUser>();
  byEmail.set(owner.email.toLowerCase(), owner);
  for (const extra of extras) {
    const normalized = normalizeFixtureUser(extra);
    if (!normalized) continue;
    const key = normalized.email.toLowerCase();
    if (!byEmail.has(key)) {
      byEmail.set(key, normalized);
    }
  }
  return [...byEmail.values()];
}

function resolveFixtureMembers(name: string, documentId: string): FixtureMember[] {
  const members = readFixtureMeta(name).members ?? [];
  return members
    .filter((member) => typeof member.userEmail === 'string' && member.userEmail.trim())
    .map((member) => ({
      documentId: member.documentId?.trim() || documentId,
      userEmail: member.userEmail.trim(),
      role: member.role as UserRole | undefined,
    }));
}

export type SeedFixtureResult = LoadFixturesResult & {
  documentId: string;
  bodyLength: number;
  title: string;
  name: string;
};

/**
 * Read `{name}.md` + optional `{name}.notes.json` / `{name}.meta.json` from
 * FIXTURES_DIR and seed via `POST /api/test/fixtures`.
 *
 * Passes a stable document `id` so re-seeding the same stem updates in place
 * without wiping other fixtures (`reset` defaults to false).
 */
export async function seedNamedFixture(
  name: string,
  options: SeedFixtureOptions = {},
): Promise<SeedFixtureResult> {
  const fixture = readNamedFixture(name, { title: options.title });
  const users = resolveFixtureUsers(name, options);
  const owner = users[0]!;
  const members = resolveFixtureMembers(name, fixture.id);
  const result = await loadFixtures(
    {
      reset: options.reset ?? false,
      users,
      documents: [
        {
          id: fixture.id,
          title: fixture.title,
          body: fixture.body,
          notes: fixture.notes,
          biblio: fixture.biblio,
          userEmail: owner.email,
          author: owner.name,
          language: options.language ?? fixture.language,
        },
      ],
      members: members.length > 0 ? members : undefined,
    },
    {
      apiUrl: options.apiUrl,
      post: options.post,
      request: options.request,
    },
  );
  const documentId = result.documents?.[0]?.id;
  if (!documentId) {
    throw new Error(`Fixture seed "${fixture.name}" did not return a document id`);
  }
  return {
    ...result,
    documentId,
    bodyLength: fixture.body.length,
    title: fixture.title,
    name: fixture.name,
  };
}

/** @deprecated Use `seedNamedFixture`. */
export const seedFixture = seedNamedFixture;

/** Convenience for Playwright tests: `seedNamedFixture(name, { request, user })`. */
export async function seedFixtureWithRequest(
  request: PlaywrightFixtureRequest,
  name: string,
  options: Omit<SeedFixtureOptions, 'request' | 'post'> = {},
): Promise<SeedFixtureResult> {
  return seedNamedFixture(name, { ...options, request });
}
