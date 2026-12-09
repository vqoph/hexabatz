import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  type FetchBaseQueryMeta,
} from '@reduxjs/toolkit/query/react';
import type { BaseQueryApi } from '@reduxjs/toolkit/query';
import { getApiBaseUrl } from '@/lib/platform/api-url';
import { getOrCreateClientId } from '@/lib/platform/client-id';
import { clearUser, setUser } from '@/store/slices/user.slice';
import type { User } from '@/store/slices/user.slice';

const baseUrl = getApiBaseUrl();

const baseQuery = fetchBaseQuery({
  baseUrl,
  credentials: 'include',
  prepareHeaders: (headers) => {
    if (typeof window === 'undefined') return headers;
    const clientId = getOrCreateClientId();
    if (clientId) headers.set('X-Client-Id', clientId);
    return headers;
  },
});

/** Response shape from POST /api/auth/refresh (and login) */
interface AuthResponse {
  accessToken?: string;
  refreshToken?: string;
  user: User;
}

let refreshPromise: Promise<AuthResponse | null> | null = null;

async function refreshAccessToken(): Promise<AuthResponse | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AuthResponse;
    if (data.user) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

async function doRefresh(api: BaseQueryApi): Promise<AuthResponse | null> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  const result = await refreshPromise;
  if (result?.user) {
    api.dispatch(setUser(result.user));
  }
  return result;
}

/**
 * baseQuery with automatic token refresh on 401 (session) and 403 (stale
 * rolesByDocumentId after create-on-another-client).
 * Uses a single in-flight refresh promise so concurrent failures don't
 * trigger multiple refresh calls. Auth is cookie-based (credentials: include).
 */
const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError,
  Record<string, unknown>,
  FetchBaseQueryMeta
> = async (args, api, extraOptions) => {
  let result = await baseQuery(args, api, extraOptions);
  const status = result.error?.status;

  if (status === 401 || status === 403) {
    const errorData = result.error?.data;
    const code =
      errorData && typeof errorData === 'object' && 'code' in errorData
        ? (errorData as { code?: unknown }).code
        : undefined;
    // Google Drive/Docs reauth — not a Hexabatz session failure
    if (code === 'GOOGLE_REAUTH_REQUIRED') {
      return result;
    }

    const refreshed = await doRefresh(api);
    if (refreshed) {
      result = await baseQuery(args, api, extraOptions);
    } else if (status === 401) {
      api.dispatch(clearUser());
    }
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'baseApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['User', 'Document', 'GoogleIntegration', 'GoogleDocs', 'AdminUser', 'Invitation'],
  endpoints: () => ({}),
});
