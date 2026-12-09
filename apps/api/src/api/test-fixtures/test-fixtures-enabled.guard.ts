import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';

const FIXTURES_TOKEN_HEADER = 'x-fixtures-token';

@Injectable()
export class TestFixturesEnabledGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException();
    }
    if (process.env.ENABLE_TEST_FIXTURES !== 'true') {
      throw new NotFoundException();
    }

    const expected = process.env.FIXTURES_TOKEN;
    if (expected === undefined || expected === '') {
      throw new NotFoundException();
    }

    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
    }>();
    const raw = request.headers?.[FIXTURES_TOKEN_HEADER];
    const provided = Array.isArray(raw) ? raw[0] : raw;
    if (provided !== expected) {
      throw new NotFoundException();
    }

    return true;
  }
}
