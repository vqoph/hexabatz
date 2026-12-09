import type { CookieOptions, Request, Response } from 'express';

export const ACCESS_COOKIE = 'mt_access';
export const REFRESH_COOKIE = 'mt_refresh';

export type AuthCookieTokens = {
  accessToken: string;
  refreshToken: string;
};

export type AuthCookieTtls = {
  accessMaxAgeSec: number;
  refreshMaxAgeSec: number;
};

function baseCookieOptions(maxAgeSec?: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    ...(maxAgeSec !== undefined ? { maxAge: maxAgeSec * 1000 } : {}),
  };
}

/** Set httpOnly access + refresh cookies (dual delivery with JSON body for mobile). */
export function setAuthCookies(
  res: Response,
  tokens: AuthCookieTokens,
  ttls: AuthCookieTtls,
): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, baseCookieOptions(ttls.accessMaxAgeSec));
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, baseCookieOptions(ttls.refreshMaxAgeSec));
}

/** Update only the access cookie (e.g. after document create membership JWT refresh). */
export function setAccessCookie(res: Response, accessToken: string, accessMaxAgeSec: number): void {
  res.cookie(ACCESS_COOKIE, accessToken, baseCookieOptions(accessMaxAgeSec));
}

export function clearAuthCookies(res: Response): void {
  const opts = baseCookieOptions();
  res.clearCookie(ACCESS_COOKIE, opts);
  res.clearCookie(REFRESH_COOKIE, opts);
}

export function readAccessCookie(req: Request): string | null {
  const value = req.cookies?.[ACCESS_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function readRefreshCookie(req: Request): string | null {
  const value = req.cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : null;
}
