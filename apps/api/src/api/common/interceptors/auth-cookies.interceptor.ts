import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import type { Response } from 'express';
import {
  AUTH_COOKIES_KEY,
  type AuthCookiesMode,
} from '@/api/common/decorators/auth-cookies.decorator';
import { AuthCookiesService } from '@/infra/auth/auth-cookies.service';

function readStringField(data: unknown, key: string): string | null {
  if (!data || typeof data !== 'object') return null;
  const value = (data as Record<string, unknown>)[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

@Injectable()
export class AuthCookiesInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly authCookies: AuthCookiesService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const mode = this.reflector.getAllAndOverride<AuthCookiesMode | undefined>(AUTH_COOKIES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!mode) {
      return next.handle();
    }

    const res = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      tap((data) => {
        if (mode === 'clear') {
          this.authCookies.clear(res);
          return;
        }

        if (mode === 'pair') {
          const accessToken = readStringField(data, 'accessToken');
          const refreshToken = readStringField(data, 'refreshToken');
          if (accessToken && refreshToken) {
            this.authCookies.setPair(res, { accessToken, refreshToken });
          }
          return;
        }

        if (mode === 'access') {
          const accessToken = readStringField(data, 'accessToken');
          if (accessToken) {
            this.authCookies.setAccess(res, accessToken);
          }
        }
      }),
    );
  }
}
