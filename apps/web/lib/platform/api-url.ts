/**
 * API origin for browser/client calls.
 *
 * - Local / e2e: set `NEXT_PUBLIC_API_URL` (e.g. `http://localhost:3001`) when
 *   web and API run on different ports.
 * - Production behind Caddy (same host for UI + `/api`): leave unset → empty
 *   base so `resolveApiUrl` builds relative `/api/...` paths.
 */
export function getApiBaseUrl(): string {
  const env = process.env.NEXT_PUBLIC_API_URL;
  if (env !== undefined && env !== '') {
    return env.replace(/\/$/, '');
  }
  return '';
}

/** Resolve an API-relative path (e.g. `/api/documents/…/thumbnail/light`). */
export function resolveApiUrl(relativePath: string): string {
  const path = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  return `${getApiBaseUrl()}${path}`;
}
