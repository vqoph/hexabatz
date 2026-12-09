import type { LoadFixturesPayload, LoadFixturesResult } from 'ts-shared';

export const DEFAULT_API_URL =
  process.env.E2E_API_URL ?? process.env.API_URL ?? 'http://127.0.0.1:3001';

export const FIXTURES_TOKEN_HEADER = 'x-fixtures-token';

export type FixtureHttpResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
};

export type FixtureHttpPost = (url: string, body?: unknown) => Promise<FixtureHttpResponse>;

/** Playwright `APIRequestContext`-shaped client (ok/status are methods). */
export type PlaywrightFixtureRequest = {
  post: (
    url: string,
    options?: { data?: unknown; headers?: Record<string, string> },
  ) => Promise<{
    ok: () => boolean;
    status: () => number;
    json: () => Promise<unknown>;
    text: () => Promise<string>;
  }>;
};

export function resolveFixturesToken(): string {
  const token = process.env.FIXTURES_TOKEN;
  if (token === undefined || token === '') {
    throw new Error(
      'FIXTURES_TOKEN env var is required to call POST /api/test/fixtures (must match the API)',
    );
  }
  return token;
}

function fixturesAuthHeaders(): Record<string, string> {
  return { [FIXTURES_TOKEN_HEADER]: resolveFixturesToken() };
}

export function createFetchPost(): FixtureHttpPost {
  return async (url, body) => {
    const headers: Record<string, string> = {
      ...fixturesAuthHeaders(),
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return {
      ok: response.ok,
      status: response.status,
      json: () => response.json(),
      text: () => response.text(),
    };
  };
}

export function playwrightFixturePost(request: PlaywrightFixtureRequest): FixtureHttpPost {
  return async (url, body) => {
    const response = await request.post(url, {
      ...(body !== undefined ? { data: body } : {}),
      headers: fixturesAuthHeaders(),
    });
    return {
      ok: response.ok(),
      status: response.status(),
      json: () => response.json(),
      text: () => response.text(),
    };
  };
}

export type FixtureHttpOptions = {
  apiUrl?: string;
  post?: FixtureHttpPost;
  request?: PlaywrightFixtureRequest;
};

function resolvePost(options?: FixtureHttpOptions): {
  apiUrl: string;
  post: FixtureHttpPost;
} {
  const apiUrl = options?.apiUrl ?? DEFAULT_API_URL;
  if (options?.post !== undefined) {
    return { apiUrl, post: options.post };
  }
  if (options?.request !== undefined) {
    return { apiUrl, post: playwrightFixturePost(options.request) };
  }
  return { apiUrl, post: createFetchPost() };
}

async function throwIfNotOk(response: FixtureHttpResponse, action: string): Promise<void> {
  if (response.ok) return;
  const body = await response.text();
  throw new Error(`${action} failed (${response.status}): ${body}`);
}

/**
 * POST `/api/test/fixtures` (requires `ENABLE_TEST_FIXTURES=true` and a matching
 * `x-fixtures-token` / `FIXTURES_TOKEN` on the API).
 * Document bodies use production notes (`[N](note:id)` + `DocumentNoteRecord[]`)
 * and optional CSL-JSON `biblio` (`[@key]` citations).
 */
export async function loadFixtures(
  payload: LoadFixturesPayload,
  options?: FixtureHttpOptions,
): Promise<LoadFixturesResult> {
  const { apiUrl, post } = resolvePost(options);
  const response = await post(`${apiUrl}/api/test/fixtures`, payload);
  await throwIfNotOk(response, 'Failed to load fixtures');
  return response.json() as Promise<LoadFixturesResult>;
}

export async function resetFixtures(options?: FixtureHttpOptions): Promise<void> {
  const { apiUrl, post } = resolvePost(options);
  const response = await post(`${apiUrl}/api/test/fixtures/reset`);
  await throwIfNotOk(response, 'Failed to reset fixtures');
}
