import type { LoadFixturesPayload, LoadFixturesResult } from 'ts-shared';
import {
  DEFAULT_API_URL,
  loadFixtures as loadFixturesHttp,
  playwrightFixturePost,
  resetFixtures as resetFixturesHttp,
} from 'fixtures';

export type {
  FixtureUser,
  FixtureDocument,
  FixtureMember,
  LoadFixturesPayload,
  LoadFixturesResult,
} from 'ts-shared';

export { LONG_DOC_FIXTURE_TITLE, seedFixture, seedNamedFixture } from 'fixtures';

export const E2E_API_URL = process.env.E2E_API_URL ?? DEFAULT_API_URL;

type ApiRequest = Parameters<typeof playwrightFixturePost>[0];

export async function loadFixtures(
  request: ApiRequest,
  payload: LoadFixturesPayload,
): Promise<LoadFixturesResult> {
  return loadFixturesHttp(payload, {
    apiUrl: E2E_API_URL,
    post: playwrightFixturePost(request),
  });
}

export async function resetFixtures(request: ApiRequest): Promise<void> {
  await resetFixturesHttp({
    apiUrl: E2E_API_URL,
    post: playwrightFixturePost(request),
  });
}
