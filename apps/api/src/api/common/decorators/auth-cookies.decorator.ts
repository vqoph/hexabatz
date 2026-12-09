import { SetMetadata } from '@nestjs/common';

export const AUTH_COOKIES_KEY = 'authCookies';

export type AuthCookiesMode = 'pair' | 'access' | 'clear';

/** Set both mt_access and mt_refresh from response body tokens. */
export const SetAuthCookies = () => SetMetadata(AUTH_COOKIES_KEY, 'pair' satisfies AuthCookiesMode);

/** Set only mt_access from response body accessToken (membership JWT refresh). */
export const SetAccessCookie = () =>
  SetMetadata(AUTH_COOKIES_KEY, 'access' satisfies AuthCookiesMode);

/** Clear auth cookies after a successful handler (e.g. logout). */
export const ClearAuthCookies = () =>
  SetMetadata(AUTH_COOKIES_KEY, 'clear' satisfies AuthCookiesMode);
