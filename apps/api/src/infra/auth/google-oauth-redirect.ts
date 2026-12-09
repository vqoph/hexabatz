import { sanitizeGoogleLinkReturnPath } from './google-oauth-state';
import type { GoogleOAuthClient } from './types/google-profile.interface';

export type AuthTokenPair = {
  accessToken: string;
  refreshToken: string;
};

export type GoogleLoginRedirect =
  { delivery: 'cookies'; url: string } | { delivery: 'fragment'; url: string };

/** Web: cookies + front callback URL (no tokens in the URL). Mobile: deep link with hash. */
export function buildGoogleLoginRedirect(
  client: GoogleOAuthClient,
  tokens: AuthTokenPair,
  frontBaseUrl: string,
): GoogleLoginRedirect {
  if (client === 'mobile') {
    const params = new URLSearchParams({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
    return {
      delivery: 'fragment',
      url: `hexabatz://auth/google/callback#${params.toString()}`,
    };
  }
  const frontBase = frontBaseUrl.replace(/\/$/, '');
  return {
    delivery: 'cookies',
    url: `${frontBase}/auth/google/callback`,
  };
}

/** Post-link landing URL for web (front path) or mobile deep link. */
export function buildGoogleLinkRedirect(
  client: GoogleOAuthClient,
  success: boolean,
  frontBaseUrl: string,
  mobileLinkBaseUrl: string,
  returnPath?: string,
): string {
  const params = new URLSearchParams({
    linked: success ? '1' : '0',
  });
  if (client === 'mobile') {
    const base = mobileLinkBaseUrl.replace(/\/$/, '');
    return `${base}?${params.toString()}`;
  }
  const frontBase = frontBaseUrl.replace(/\/$/, '');
  const path = sanitizeGoogleLinkReturnPath(returnPath) ?? '/profile/integrations';
  return `${frontBase}${path}?${params.toString()}`;
}
