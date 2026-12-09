import { resolveApiUrl } from '@/lib/platform/api-url';
import type {
  GoogleDocListItemDto,
  GoogleStatusResponseDto,
  GoogleSyncItemDto,
  GoogleSyncItemResultDto,
} from './generated';

export type GoogleSyncDirection = NonNullable<GoogleDocListItemDto['direction']>;
export type GoogleIntegrationStatus = GoogleStatusResponseDto;
export type GoogleDocListItem = GoogleDocListItemDto;
export type GoogleSyncItem = GoogleSyncItemDto;
export type GoogleSyncItemResult = GoogleSyncItemResultDto;

/** Post-link landing pages (must match API allowlist). */
export type GoogleLinkReturnPath =
  '/profile/integrations' | '/integrations/google' | `/documents/${string}`;

/**
 * Build the Google OAuth link URL for web.
 * Auth is the httpOnly access cookie (top-level navigation sends it).
 * Default return is profile integrations — account linking, not doc sync.
 */
export function getGoogleLinkUrl(
  returnPath: GoogleLinkReturnPath = '/profile/integrations',
): string {
  const params = new URLSearchParams({
    client: 'web',
    returnPath,
  });
  return `${resolveApiUrl('/api/auth/google/link')}?${params.toString()}`;
}
