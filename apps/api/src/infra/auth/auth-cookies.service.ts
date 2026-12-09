import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import {
  clearAuthCookies,
  setAccessCookie,
  setAuthCookies,
  type AuthCookieTokens,
} from '@/infra/auth/auth-cookies';

/** Façade TTL + cookie helpers for interceptor and Google OAuth redirect. */
@Injectable()
export class AuthCookiesService {
  constructor(private readonly authConfig: AuthConfigPort) {}

  setPair(res: Response, tokens: AuthCookieTokens): void {
    setAuthCookies(res, tokens, {
      accessMaxAgeSec: this.authConfig.getJwtExpiresInSeconds(),
      refreshMaxAgeSec: this.authConfig.getJwtRefreshExpiresInSeconds(),
    });
  }

  setAccess(res: Response, accessToken: string): void {
    setAccessCookie(res, accessToken, this.authConfig.getJwtExpiresInSeconds());
  }

  clear(res: Response): void {
    clearAuthCookies(res);
  }
}
