import { NotFoundException } from '@nestjs/common';
import { TestFixturesEnabledGuard } from './test-fixtures-enabled.guard';

describe('TestFixturesEnabledGuard', () => {
  const originalFixtures = process.env.ENABLE_TEST_FIXTURES;
  const originalToken = process.env.FIXTURES_TOKEN;
  const originalNodeEnv = process.env.NODE_ENV;
  const guard = new TestFixturesEnabledGuard();

  function makeContext(token?: string) {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: token === undefined ? {} : { 'x-fixtures-token': token },
        }),
      }),
    } as never;
  }

  afterEach(() => {
    if (originalFixtures === undefined) {
      delete process.env.ENABLE_TEST_FIXTURES;
    } else {
      process.env.ENABLE_TEST_FIXTURES = originalFixtures;
    }
    if (originalToken === undefined) {
      delete process.env.FIXTURES_TOKEN;
    } else {
      process.env.FIXTURES_TOKEN = originalToken;
    }
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it('allows the route when fixtures are enabled with a matching token', () => {
    process.env.ENABLE_TEST_FIXTURES = 'true';
    process.env.FIXTURES_TOKEN = 'secret-token';
    process.env.NODE_ENV = 'development';
    expect(guard.canActivate(makeContext('secret-token'))).toBe(true);
  });

  it('hides the route when the flag is off', () => {
    process.env.ENABLE_TEST_FIXTURES = 'false';
    process.env.FIXTURES_TOKEN = 'secret-token';
    process.env.NODE_ENV = 'development';
    expect(() => guard.canActivate(makeContext('secret-token'))).toThrow(NotFoundException);
  });

  it('hides the route when FIXTURES_TOKEN is unset', () => {
    process.env.ENABLE_TEST_FIXTURES = 'true';
    delete process.env.FIXTURES_TOKEN;
    process.env.NODE_ENV = 'development';
    expect(() => guard.canActivate(makeContext('anything'))).toThrow(NotFoundException);
  });

  it('hides the route when the token header does not match', () => {
    process.env.ENABLE_TEST_FIXTURES = 'true';
    process.env.FIXTURES_TOKEN = 'secret-token';
    process.env.NODE_ENV = 'development';
    expect(() => guard.canActivate(makeContext('wrong'))).toThrow(NotFoundException);
  });

  it('hides the route when the token header is missing', () => {
    process.env.ENABLE_TEST_FIXTURES = 'true';
    process.env.FIXTURES_TOKEN = 'secret-token';
    process.env.NODE_ENV = 'development';
    expect(() => guard.canActivate(makeContext())).toThrow(NotFoundException);
  });

  it('hides the route in production even if the flag and token match', () => {
    process.env.ENABLE_TEST_FIXTURES = 'true';
    process.env.FIXTURES_TOKEN = 'secret-token';
    process.env.NODE_ENV = 'production';
    expect(() => guard.canActivate(makeContext('secret-token'))).toThrow(NotFoundException);
  });
});
