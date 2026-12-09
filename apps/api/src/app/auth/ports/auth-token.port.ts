import { UserRole } from '@/domain/enums/user-role';

export interface TokenPayload {
  sub: string;
  email: string;
  jti: string;
  rolesByDocumentId: Record<string, UserRole>;
  isSuperAdmin: boolean;
}

export abstract class AuthTokenPort {
  abstract sign(payload: TokenPayload, secret?: string, expiresIn?: number): string;
}
