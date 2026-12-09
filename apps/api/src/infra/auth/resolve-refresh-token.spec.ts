import { BadRequestException } from '@nestjs/common';
import { requireRefreshToken } from './resolve-refresh-token';

describe('requireRefreshToken', () => {
  it('prefers the body token over the cookie', () => {
    expect(requireRefreshToken('from-body', 'from-cookie')).toBe('from-body');
  });

  it('falls back to the cookie when the body is empty', () => {
    expect(requireRefreshToken(undefined, 'from-cookie')).toBe('from-cookie');
  });

  it('rejects when neither body nor cookie provides a token', () => {
    expect(() => requireRefreshToken(undefined, null)).toThrow(BadRequestException);
    expect(() => requireRefreshToken('', null)).toThrow(BadRequestException);
  });
});
