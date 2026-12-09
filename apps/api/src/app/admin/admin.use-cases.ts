import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { User } from '@/domain/entities/user.entity';
import {
  Invitation,
  InvitationStatus,
  defaultInvitationExpiresAt,
} from '@/domain/entities/invitation.entity';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { InvitationRepositoryPort } from '@/app/invitation/ports/invitation.repository.port';
import { DocumentPaginationUseCases } from '@/app/document/pagination/document-pagination.use-cases';
import { createInvitationTokenPair } from '@/app/auth/invitation-token';

export type InvitationView = {
  id: string;
  createdByUserId: string;
  expiresAt: Date;
  usedAt: Date | null;
  usedByUserId: string | null;
  revokedAt: Date | null;
  createdAt: Date;
  status: InvitationStatus;
};

export type CreatedInvitationView = InvitationView & {
  token: string;
  inviteUrl: string;
};

@Injectable()
export class AdminUseCases {
  constructor(
    private readonly userRepository: UserRepositoryPort,
    private readonly invitationRepository: InvitationRepositoryPort,
    private readonly documentPagination: DocumentPaginationUseCases,
    private readonly configService: ConfigService,
  ) {}

  async listPendingUsers(requesterId: string): Promise<User[]> {
    await this.assertSuperAdmin(requesterId);
    return this.userRepository.findPending();
  }

  async listUsers(requesterId: string): Promise<User[]> {
    await this.assertSuperAdmin(requesterId);
    return this.userRepository.findAll();
  }

  async approveUser(requesterId: string, userId: string): Promise<User> {
    await this.assertSuperAdmin(requesterId);
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    user.isApproved = true;
    return this.userRepository.save(user);
  }

  async revokeUserApproval(requesterId: string, userId: string): Promise<User> {
    await this.assertSuperAdmin(requesterId);
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (user.isSuperAdmin) {
      throw new ForbiddenException('Cannot revoke approval of a super admin');
    }
    user.isApproved = false;
    return this.userRepository.save(user);
  }

  async rejectUser(requesterId: string, userId: string): Promise<void> {
    await this.assertSuperAdmin(requesterId);
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (user.isSuperAdmin) {
      throw new ForbiddenException('Cannot reject a super admin');
    }
    await this.userRepository.delete(user);
  }

  async createInvitation(
    requesterId: string,
    expiresInDays?: number,
  ): Promise<CreatedInvitationView> {
    await this.assertSuperAdmin(requesterId);

    const { rawToken, tokenHash } = createInvitationTokenPair();
    const expiresAt =
      expiresInDays !== undefined
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        : defaultInvitationExpiresAt();

    const invitation = await this.invitationRepository.create({
      tokenHash,
      createdByUserId: requesterId,
      expiresAt,
    });

    return {
      ...this.toInvitationView(invitation),
      token: rawToken,
      inviteUrl: this.buildInviteUrl(rawToken),
    };
  }

  async listInvitations(requesterId: string): Promise<InvitationView[]> {
    await this.assertSuperAdmin(requesterId);
    const invitations = await this.invitationRepository.findAll();
    return invitations.map((invitation) => this.toInvitationView(invitation));
  }

  async revokeInvitation(requesterId: string, invitationId: string): Promise<InvitationView> {
    await this.assertSuperAdmin(requesterId);
    const invitation = await this.invitationRepository.findById(invitationId);
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.usedAt !== null && invitation.usedAt !== undefined) {
      throw new BadRequestException('Cannot revoke an already used invitation');
    }
    if (invitation.revokedAt === null || invitation.revokedAt === undefined) {
      await this.invitationRepository.revoke(invitation);
    }
    return this.toInvitationView(invitation);
  }

  async regenerateAllThumbnails(requesterId: string): Promise<{
    processed: number;
    failed: number;
    errors: string[];
  }> {
    await this.assertSuperAdmin(requesterId);
    return this.documentPagination.regenerateAllListThumbnails();
  }

  private toInvitationView(invitation: Invitation): InvitationView {
    return {
      id: invitation.id,
      createdByUserId: invitation.createdByUserId,
      expiresAt: invitation.expiresAt,
      usedAt: invitation.usedAt ?? null,
      usedByUserId: invitation.usedByUserId ?? null,
      revokedAt: invitation.revokedAt ?? null,
      createdAt: invitation.createdAt,
      status: invitation.status(),
    };
  }

  private buildInviteUrl(rawToken: string): string {
    const base = (
      this.configService.get<string>('frontUrls.base') || 'http://localhost:3000'
    ).replace(/\/$/, '');
    return `${base}/register?invite=${encodeURIComponent(rawToken)}`;
  }

  private async assertSuperAdmin(userId: string): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user?.isSuperAdmin) {
      throw new ForbiddenException('Super admin only');
    }
    return user;
  }
}
