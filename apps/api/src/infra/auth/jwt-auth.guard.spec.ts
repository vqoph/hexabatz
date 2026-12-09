import { jwtFromRequestOrQuery } from '@/infra/auth/jwt-auth.guard';
import { ACCESS_COOKIE } from '@/infra/auth/auth-cookies';
import type { Request } from 'express';

describe('jwtFromRequestOrQuery', () => {
  it('prefers Bearer over cookie and query', () => {
    const req = {
      headers: { authorization: 'Bearer from-header' },
      cookies: { [ACCESS_COOKIE]: 'from-cookie' },
      query: { accessToken: 'from-query' },
    } as unknown as Request;

    expect(jwtFromRequestOrQuery(req)).toBe('from-header');
  });

  it('falls back to mt_access cookie before query', () => {
    const req = {
      headers: {},
      cookies: { [ACCESS_COOKIE]: 'from-cookie' },
      query: { accessToken: 'from-query' },
    } as unknown as Request;

    expect(jwtFromRequestOrQuery(req)).toBe('from-cookie');
  });

  it('falls back to accessToken query for mobile link', () => {
    const req = {
      headers: {},
      cookies: {},
      query: { accessToken: 'from-query' },
    } as unknown as Request;

    expect(jwtFromRequestOrQuery(req)).toBe('from-query');
  });
});
