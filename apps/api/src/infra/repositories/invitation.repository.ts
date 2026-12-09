import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Invitation } from '@/domain/entities/invitation.entity';
import {
  InvitationRepositoryPort,
  CreateInvitationData,
} from '@/app/invitation/ports/invitation.repository.port';

@Injectable()
export class InvitationRepository extends InvitationRepositoryPort {
  constructor(
    @InjectRepository(Invitation)
    private readonly invitationRepository: EntityRepository<Invitation>,
  ) {
    super();
  }

  private get em() {
    return this.invitationRepository.getEntityManager();
  }

  async create(data: CreateInvitationData): Promise<Invitation> {
    const invitation = new Invitation();
    invitation.tokenHash = data.tokenHash;
    invitation.createdByUserId = data.createdByUserId;
    invitation.expiresAt = data.expiresAt;

    await this.em.persist(invitation).flush();
    return invitation;
  }

  async findById(id: string): Promise<Invitation | null> {
    return this.invitationRepository.findOne({ id });
  }

  async findByTokenHash(tokenHash: string): Promise<Invitation | null> {
    return this.invitationRepository.findOne({ tokenHash });
  }

  async findAll(): Promise<Invitation[]> {
    return this.invitationRepository.findAll({ orderBy: { createdAt: 'DESC' } });
  }

  async save(invitation: Invitation): Promise<Invitation> {
    await this.em.persist(invitation).flush();
    return invitation;
  }

  async markUsed(invitation: Invitation, usedByUserId: string): Promise<Invitation> {
    invitation.usedAt = new Date();
    invitation.usedByUserId = usedByUserId;
    return this.save(invitation);
  }

  async revoke(invitation: Invitation): Promise<Invitation> {
    invitation.revokedAt = new Date();
    return this.save(invitation);
  }
}
