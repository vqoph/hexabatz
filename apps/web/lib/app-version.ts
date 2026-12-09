import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Product version for the web shell (server-only).
 *
 * Deploy: `APP_VERSION` is injected by compose (from `version.txt` on the CI
 * runner). The web image does **not** ship `version.txt`.
 *
 * Local `next dev`: `APP_VERSION` is unset unless exported / put in `.env.local`,
 * so we fall back to reading the monorepo-root `version.txt` from disk.
 */
export function resolveAppVersion(): string {
  const fromEnv = process.env.APP_VERSION?.trim();
  if (fromEnv !== undefined && fromEnv !== '' && fromEnv !== 'unknown') {
    return fromEnv;
  }

  // Local-only fallback — never relied on in production containers.
  for (const candidate of [
    join(process.cwd(), 'version.txt'),
    join(process.cwd(), '../../version.txt'),
  ]) {
    try {
      const fromFile = readFileSync(candidate, 'utf8').trim();
      if (fromFile !== '') {
        return fromFile;
      }
    } catch {
      // try next candidate
    }
  }

  return '';
}
