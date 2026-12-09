import type { FixtureUser } from 'ts-shared';

/**
 * Default owner used by e2e and named fixture seeds when no user is passed.
 * Approved automatically via `POST /api/test/fixtures`.
 */
export const DEFAULT_FIXTURE_USER: FixtureUser = {
  email: 'writer@hexabatz.com',
  password: 'password123',
  name: 'Writer',
};

/**
 * Second account for public/private access checks: logged in, but not a
 * member of seeded documents unless meta `members` says otherwise.
 */
export const SECOND_FIXTURE_USER: FixtureUser = {
  email: 'reader@hexabatz.com',
  password: 'password123',
  name: 'Reader',
};
