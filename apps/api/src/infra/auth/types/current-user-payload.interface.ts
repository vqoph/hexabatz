import { UserRole } from '@/domain/enums/user-role';

export interface CurrentUserPayload {
  userId: string;
  email: string;
  jti: string;
  rolesByDocumentId?: Record<string, UserRole>;
  isSuperAdmin?: boolean;
}
