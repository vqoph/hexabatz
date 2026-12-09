import { HttpException, HttpStatus } from '@nestjs/common';

export const GOOGLE_REAUTH_REQUIRED = 'GOOGLE_REAUTH_REQUIRED';

/** Thrown when the stored Google refresh token is expired or revoked. */
export class GoogleReauthRequiredException extends HttpException {
  constructor() {
    super(
      {
        message: 'Google reconnection required',
        code: GOOGLE_REAUTH_REQUIRED,
      },
      HttpStatus.UNAUTHORIZED,
    );
  }
}

export function isGoogleInvalidGrantError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const err = error as {
    code?: unknown;
    response?: { data?: { error?: unknown } };
    errors?: Array<{ reason?: unknown }>;
    message?: unknown;
  };

  if (err.code === 400 || err.code === '400') {
    const oauthError = err.response?.data?.error;
    if (oauthError === 'invalid_grant') return true;
  }

  if (
    Array.isArray(err.errors) &&
    err.errors.some((e) => e.reason === 'authError' || e.reason === 'invalid')
  ) {
    const message = typeof err.message === 'string' ? err.message : '';
    if (/invalid_grant|token.*(expired|revoked)/i.test(message)) {
      return true;
    }
  }

  if (typeof err.message === 'string') {
    return /invalid_grant|Token has been expired or revoked/i.test(err.message);
  }

  return false;
}
