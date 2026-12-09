import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Session } from '@/domain/entities/session.entity';
import { User } from '@/domain/entities/user.entity';
import {
  SessionRepositoryPort,
  CreateSessionRefreshOptions,
} from '@/app/session/ports/session.repository.port';

@Injectable()
export class SessionRepository extends SessionRepositoryPort {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: EntityRepository<Session>,
  ) {
    super();
  }

  private get em() {
    return this.sessionRepository.getEntityManager();
  }

  async create(
    userId: string,
    jti: string,
    expiresAt: Date,
    refresh?: CreateSessionRefreshOptions,
  ): Promise<Session> {
    const session = this.em.create(Session, {
      user: this.em.getReference(User, userId),
      jti,
      expiresAt,
      ...(refresh && {
        refreshTokenHash: refresh.refreshTokenHash,
        refreshExpiresAt: refresh.refreshExpiresAt,
      }),
      createdAt: new Date(),
    });
    await this.em.persist(session).flush();
    return session;
  }

  async findByJti(jti: string): Promise<Session | null> {
    return this.em.findOne(
      Session,
      { jti, expiresAt: { $gt: new Date() } },
      { populate: ['user'] },
    );
  }

  async findByRefreshTokenHash(refreshTokenHash: string): Promise<Session | null> {
    const now = new Date();
    return this.em.findOne(
      Session,
      {
        refreshTokenHash,
        refreshExpiresAt: { $gt: now },
      },
      { populate: ['user'] },
    );
  }

  async updateForRefresh(
    session: Session,
    jti: string,
    expiresAt: Date,
    refreshTokenHash: string,
    refreshExpiresAt: Date,
  ): Promise<void> {
    session.jti = jti;
    session.expiresAt = expiresAt;
    session.refreshTokenHash = refreshTokenHash;
    session.refreshExpiresAt = refreshExpiresAt;
    await this.em.persist(session).flush();
  }

  async deleteByJti(jti: string): Promise<boolean> {
    const session = await this.em.findOne(Session, { jti });
    if (!session) return false;
    await this.em.remove(session).flush();
    return true;
  }
}
