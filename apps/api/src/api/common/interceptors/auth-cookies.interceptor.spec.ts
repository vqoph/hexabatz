import { of, firstValueFrom } from 'rxjs';
import { Reflector } from '@nestjs/core';
import { AuthCookiesInterceptor } from '@/api/common/interceptors/auth-cookies.interceptor';
import { AUTH_COOKIES_KEY } from '@/api/common/decorators/auth-cookies.decorator';
import { AuthCookiesService } from '@/infra/auth/auth-cookies.service';
import type { CallHandler, ExecutionContext } from '@nestjs/common';

describe('AuthCookiesInterceptor', () => {
  let interceptor: AuthCookiesInterceptor;
  let reflector: { getAllAndOverride: jest.Mock };
  let authCookies: jest.Mocked<Pick<AuthCookiesService, 'setPair' | 'setAccess' | 'clear'>>;
  let res: { cookie: jest.Mock };

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    authCookies = {
      setPair: jest.fn(),
      setAccess: jest.fn(),
      clear: jest.fn(),
    };
    res = { cookie: jest.fn() };
    interceptor = new AuthCookiesInterceptor(
      reflector as unknown as Reflector,
      authCookies as unknown as AuthCookiesService,
    );
  });

  function context(): ExecutionContext {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getResponse: () => res,
      }),
    } as never;
  }

  function handler(data: unknown): CallHandler {
    return { handle: () => of(data) };
  }

  it('no-ops when metadata is absent', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    await firstValueFrom(
      interceptor.intercept(context(), handler({ accessToken: 'a', refreshToken: 'r' })),
    );
    expect(authCookies.setPair).not.toHaveBeenCalled();
  });

  it('pair mode sets both cookies from body', async () => {
    reflector.getAllAndOverride.mockReturnValue('pair');
    await firstValueFrom(
      interceptor.intercept(context(), handler({ accessToken: 'a', refreshToken: 'r', user: {} })),
    );
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(AUTH_COOKIES_KEY, expect.any(Array));
    expect(authCookies.setPair).toHaveBeenCalledWith(res, {
      accessToken: 'a',
      refreshToken: 'r',
    });
  });

  it('access mode sets only access cookie', async () => {
    reflector.getAllAndOverride.mockReturnValue('access');
    await firstValueFrom(
      interceptor.intercept(context(), handler({ accessToken: 'a', document: {} })),
    );
    expect(authCookies.setAccess).toHaveBeenCalledWith(res, 'a');
  });

  it('clear mode clears cookies', async () => {
    reflector.getAllAndOverride.mockReturnValue('clear');
    await firstValueFrom(interceptor.intercept(context(), handler(undefined)));
    expect(authCookies.clear).toHaveBeenCalledWith(res);
  });

  it('pair mode no-ops when tokens are missing', async () => {
    reflector.getAllAndOverride.mockReturnValue('pair');
    await firstValueFrom(interceptor.intercept(context(), handler({ user: {} })));
    expect(authCookies.setPair).not.toHaveBeenCalled();
  });
});
