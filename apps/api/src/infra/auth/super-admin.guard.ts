import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { CurrentUserPayload } from './types/current-user-payload.interface';

/** Requires JWT payload `isSuperAdmin === true` (set at token issue time). */
@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      user?: CurrentUserPayload;
    }>();
    if (request.user?.isSuperAdmin === true) {
      return true;
    }
    throw new ForbiddenException('Super admin only');
  }
}
