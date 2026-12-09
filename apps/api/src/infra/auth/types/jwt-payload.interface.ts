import { UserRole } from '@/domain/enums/user-role';

export interface JwtPayload {
  sub: string;
  email: string;
  jti: string;
  rolesByDocumentId?: Record<string, UserRole>;
  isSuperAdmin?: boolean;
}
