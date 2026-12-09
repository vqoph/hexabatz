import { AuthCookiesService } from '@/infra/auth/auth-cookies.service';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '@/infra/auth/auth-cookies';
import type { Response } from 'express';

describe('AuthCookiesService', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  function createService(): {
    service: AuthCookiesService;
    res: Response & { cookie: jest.Mock; clearCookie: jest.Mock };
  } {
    process.env.NODE_ENV = 'development';
    const config = {
      getJwtExpiresInSeconds: () => 3600,
      getJwtRefreshExpiresInSeconds: () => 604800,
    } as unknown as AuthConfigPort;
    const service = new AuthCookiesService(config);
    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as never;
    return { service, res };
  }

  it('setPair writes access and refresh cookies with TTLs', () => {
    const { service, res } = createService();
    service.setPair(res, { accessToken: 'a', refreshToken: 'r' });
    expect(res.cookie).toHaveBeenCalledWith(
      ACCESS_COOKIE,
      'a',
      expect.objectContaining({ maxAge: 3600_000 }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_COOKIE,
      'r',
      expect.objectContaining({ maxAge: 604_800_000 }),
    );
  });

  it('setAccess writes only the access cookie', () => {
    const { service, res } = createService();
    service.setAccess(res, 'a');
    expect(res.cookie).toHaveBeenCalledWith(ACCESS_COOKIE, 'a', expect.any(Object));
    expect(res.cookie).toHaveBeenCalledTimes(1);
  });

  it('clear clears both cookies', () => {
    const { service, res } = createService();
    service.clear(res);
    expect(res.clearCookie).toHaveBeenCalledWith(ACCESS_COOKIE, expect.any(Object));
    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, expect.any(Object));
  });
});
