import { Action } from './ability.factory';
import { UserRole } from '@/domain/enums/user-role';

export abstract class AccessControlPort {
  /**
   * Authorizes a user for a given action on a resource.
   * Throws ForbiddenException if access is denied.
   */
  abstract authorize(
    userId: string,
    action: Action,
    resource: unknown,
    userRoles?: Record<string, UserRole>,
  ): Promise<void>;
}
