import { E2E_API_URL } from './fixtures';

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export async function loginViaApi(
  request: {
    post: (
      url: string,
      options?: { data?: unknown },
    ) => Promise<{
      ok: () => boolean;
      status: () => number;
      json: () => Promise<AuthTokens & { user?: unknown }>;
      text: () => Promise<string>;
    }>;
  },
  email: string,
  password: string,
): Promise<AuthTokens> {
  const response = await request.post(`${E2E_API_URL}/api/auth/login`, {
    data: { email, password },
  });

  if (!response.ok()) {
    const body = await response.text();
    throw new Error(`Login failed (${response.status()}): ${body}`);
  }

  const body = await response.json();
  return {
    accessToken: body.accessToken,
    refreshToken: body.refreshToken,
  };
}
