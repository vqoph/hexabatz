import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ExtractJwt } from 'passport-jwt';
import type { Request } from 'express';
import { readAccessCookie } from '@/infra/auth/auth-cookies';

/**
 * JWT guard that also accepts httpOnly cookie or `?accessToken=` for mobile
 * ASWebAuthenticationSession (browser redirect cannot set Authorization headers).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }
}

/**
 * Extract JWT: Bearer header, then `mt_access` cookie, then `accessToken` query.
 */
export function jwtFromRequestOrQuery(req: Request): string | null {
  const fromHeader = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  if (fromHeader) return fromHeader;
  const fromCookie = readAccessCookie(req);
  if (fromCookie) return fromCookie;
  const q = req.query?.accessToken;
  if (typeof q === 'string' && q.length > 0) return q;
  return null;
}
