import { Session } from '@/domain/entities/session.entity';

export interface CreateSessionRefreshOptions {
  refreshTokenHash: string;
  refreshExpiresAt: Date;
}

export abstract class SessionRepositoryPort {
  abstract create(
    userId: string,
    jti: string,
    expiresAt: Date,
    refresh?: CreateSessionRefreshOptions,
  ): Promise<Session>;
  abstract findByJti(jti: string): Promise<Session | null>;
  abstract findByRefreshTokenHash(refreshTokenHash: string): Promise<Session | null>;
  abstract updateForRefresh(
    session: Session,
    jti: string,
    expiresAt: Date,
    refreshTokenHash: string,
    refreshExpiresAt: Date,
  ): Promise<void>;
  abstract deleteByJti(jti: string): Promise<boolean>;
}
