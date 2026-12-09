import { Invitation } from '@/domain/entities/invitation.entity';

export interface CreateInvitationData {
  tokenHash: string;
  createdByUserId: string;
  expiresAt: Date;
}

export abstract class InvitationRepositoryPort {
  abstract create(data: CreateInvitationData): Promise<Invitation>;
  abstract findById(id: string): Promise<Invitation | null>;
  abstract findByTokenHash(tokenHash: string): Promise<Invitation | null>;
  abstract findAll(): Promise<Invitation[]>;
  abstract save(invitation: Invitation): Promise<Invitation>;
  abstract markUsed(invitation: Invitation, usedByUserId: string): Promise<Invitation>;
  abstract revoke(invitation: Invitation): Promise<Invitation>;
}
