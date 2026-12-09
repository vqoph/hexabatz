import { BadRequestException } from '@nestjs/common';

/**
 * Prefer body refresh token, then httpOnly cookie.
 * Throws when neither source provides a non-empty token.
 */
export function requireRefreshToken(
  fromBody: string | undefined,
  fromCookie: string | null,
): string {
  const token = fromBody || fromCookie || undefined;
  if (token === undefined || token.length === 0) {
    throw new BadRequestException('refreshToken is required (body or cookie)');
  }
  return token;
}
