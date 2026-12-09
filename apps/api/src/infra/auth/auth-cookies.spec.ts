import type { Response } from 'express';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  setAccessCookie,
  setAuthCookies,
} from '@/infra/auth/auth-cookies';

describe('auth-cookies', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  function mockRes(): Response & { cookie: jest.Mock; clearCookie: jest.Mock } {
    return {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as never;
  }

  it('sets httpOnly Lax cookies with maxAge from TTLs', () => {
    process.env.NODE_ENV = 'development';
    const res = mockRes();

    setAuthCookies(
      res,
      { accessToken: 'access', refreshToken: 'refresh' },
      { accessMaxAgeSec: 3600, refreshMaxAgeSec: 604800 },
    );

    expect(res.cookie).toHaveBeenCalledWith(ACCESS_COOKIE, 'access', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
      maxAge: 3600_000,
    });
    expect(res.cookie).toHaveBeenCalledWith(REFRESH_COOKIE, 'refresh', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
      maxAge: 604_800_000,
    });
  });

  it('sets Secure flag in production', () => {
    process.env.NODE_ENV = 'production';
    const res = mockRes();

    setAccessCookie(res, 'access', 60);

    expect(res.cookie).toHaveBeenCalledWith(
      ACCESS_COOKIE,
      'access',
      expect.objectContaining({ secure: true, httpOnly: true, sameSite: 'lax' }),
    );
  });

  it('clears both auth cookies', () => {
    process.env.NODE_ENV = 'development';
    const res = mockRes();

    clearAuthCookies(res);

    expect(res.clearCookie).toHaveBeenCalledWith(
      ACCESS_COOKIE,
      expect.objectContaining({ httpOnly: true, path: '/', sameSite: 'lax' }),
    );
    expect(res.clearCookie).toHaveBeenCalledWith(
      REFRESH_COOKIE,
      expect.objectContaining({ httpOnly: true, path: '/', sameSite: 'lax' }),
    );
  });
});
