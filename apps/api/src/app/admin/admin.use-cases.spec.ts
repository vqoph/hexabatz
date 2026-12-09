import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminUseCases } from './admin.use-cases';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { InvitationRepositoryPort } from '@/app/invitation/ports/invitation.repository.port';
import { DocumentPaginationUseCases } from '@/app/document/pagination/document-pagination.use-cases';
import { User } from '@/domain/entities/user.entity';
import { Invitation } from '@/domain/entities/invitation.entity';
import { hashInvitationToken } from '@/app/auth/invitation-token';

function makeSuperAdmin(id = 'admin-1'): User {
  const admin = new User();
  admin.id = id;
  admin.email = 'admin@hexabatz.local';
  admin.isSuperAdmin = true;
  admin.isApproved = true;
  return admin;
}

function makeUser(overrides: Partial<User> = {}): User {
  const user = new User();
  user.id = overrides.id ?? 'user-1';
  user.email = overrides.email ?? 'user@example.com';
  user.isSuperAdmin = overrides.isSuperAdmin ?? false;
  user.isApproved = overrides.isApproved ?? true;
  return user;
}

function makeInvitation(overrides: Partial<Invitation> = {}): Invitation {
  const invitation = new Invitation();
  invitation.id = overrides.id ?? 'inv-1';
  invitation.tokenHash = overrides.tokenHash ?? hashInvitationToken('raw-token');
  invitation.createdByUserId = overrides.createdByUserId ?? 'admin-1';
  invitation.expiresAt = overrides.expiresAt ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  invitation.usedAt = overrides.usedAt ?? null;
  invitation.usedByUserId = overrides.usedByUserId ?? null;
  invitation.revokedAt = overrides.revokedAt ?? null;
  invitation.createdAt = overrides.createdAt ?? new Date('2026-01-01T00:00:00.000Z');
  return invitation;
}

describe('AdminUseCases', () => {
  let adminUseCases: AdminUseCases;
  let userRepository: jest.Mocked<
    Pick<UserRepositoryPort, 'findById' | 'findAll' | 'findPending' | 'save' | 'delete'>
  >;
  let invitationRepository: jest.Mocked<
    Pick<InvitationRepositoryPort, 'create' | 'findById' | 'findAll' | 'revoke'>
  >;
  let documentPagination: jest.Mocked<
    Pick<DocumentPaginationUseCases, 'regenerateAllListThumbnails'>
  >;
  let configService: jest.Mocked<Pick<ConfigService, 'get'>>;

  const superAdminId = 'admin-1';
  const regularUserId = 'user-1';

  beforeEach(() => {
    userRepository = {
      findById: jest.fn(),
      findAll: jest.fn(),
      findPending: jest.fn(),
      save: jest.fn(async (user: User) => user),
      delete: jest.fn(),
    };
    invitationRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
      revoke: jest.fn(async (invitation: Invitation) => {
        invitation.revokedAt = new Date();
        return invitation;
      }),
    };
    documentPagination = {
      regenerateAllListThumbnails: jest.fn(),
    };
    configService = {
      get: jest.fn().mockReturnValue('http://localhost:3000'),
    };
    adminUseCases = new AdminUseCases(
      userRepository as unknown as UserRepositoryPort,
      invitationRepository as unknown as InvitationRepositoryPort,
      documentPagination as unknown as DocumentPaginationUseCases,
      configService as unknown as ConfigService,
    );
  });

  function mockSuperAdmin(): void {
    userRepository.findById.mockResolvedValue(makeSuperAdmin(superAdminId));
  }

  it('regenerates all thumbnails for super admin', async () => {
    mockSuperAdmin();
    documentPagination.regenerateAllListThumbnails.mockResolvedValue({
      processed: 3,
      failed: 1,
      errors: ['doc-2: missing file'],
    });

    const result = await adminUseCases.regenerateAllThumbnails(superAdminId);

    expect(documentPagination.regenerateAllListThumbnails).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      processed: 3,
      failed: 1,
      errors: ['doc-2: missing file'],
    });
  });

  it('rejects non-super-admin callers', async () => {
    userRepository.findById.mockResolvedValue(makeUser({ id: regularUserId, isSuperAdmin: false }));

    await expect(adminUseCases.regenerateAllThumbnails(regularUserId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(documentPagination.regenerateAllListThumbnails).not.toHaveBeenCalled();
  });

  describe('invitations', () => {
    it('creates an invitation with token and invite URL', async () => {
      mockSuperAdmin();
      const created = makeInvitation({ id: 'inv-created' });
      invitationRepository.create.mockImplementation(async (data) => {
        created.tokenHash = data.tokenHash;
        created.createdByUserId = data.createdByUserId;
        created.expiresAt = data.expiresAt;
        return created;
      });

      const result = await adminUseCases.createInvitation(superAdminId, 7);

      expect(invitationRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          createdByUserId: superAdminId,
          tokenHash: expect.any(String),
          expiresAt: expect.any(Date),
        }),
      );
      expect(result.id).toBe('inv-created');
      expect(result.token).toEqual(expect.any(String));
      expect(result.token.length).toBeGreaterThan(10);
      expect(result.inviteUrl).toBe(
        `http://localhost:3000/register?invite=${encodeURIComponent(result.token)}`,
      );
      expect(result.status).toBe('pending');
      expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('lists invitations with derived status', async () => {
      mockSuperAdmin();
      const pending = makeInvitation({ id: 'inv-pending' });
      const used = makeInvitation({ id: 'inv-used', usedAt: new Date(), usedByUserId: 'u-2' });
      const revoked = makeInvitation({ id: 'inv-revoked', revokedAt: new Date() });
      invitationRepository.findAll.mockResolvedValue([pending, used, revoked]);

      const result = await adminUseCases.listInvitations(superAdminId);

      expect(result).toEqual([
        expect.objectContaining({ id: 'inv-pending', status: 'pending' }),
        expect.objectContaining({ id: 'inv-used', status: 'used' }),
        expect.objectContaining({ id: 'inv-revoked', status: 'revoked' }),
      ]);
    });

    it('revokes a pending invitation', async () => {
      mockSuperAdmin();
      const invitation = makeInvitation({ id: 'inv-1' });
      invitationRepository.findById.mockResolvedValue(invitation);

      const result = await adminUseCases.revokeInvitation(superAdminId, 'inv-1');

      expect(invitationRepository.revoke).toHaveBeenCalledWith(invitation);
      expect(result.status).toBe('revoked');
      expect(result.revokedAt).toEqual(expect.any(Date));
    });

    it('refuses to revoke an already used invitation', async () => {
      mockSuperAdmin();
      invitationRepository.findById.mockResolvedValue(
        makeInvitation({ usedAt: new Date(), usedByUserId: 'u-2' }),
      );

      await expect(adminUseCases.revokeInvitation(superAdminId, 'inv-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(invitationRepository.revoke).not.toHaveBeenCalled();
    });

    it('returns 404 when revoking an unknown invitation', async () => {
      mockSuperAdmin();
      invitationRepository.findById.mockResolvedValue(null);

      await expect(adminUseCases.revokeInvitation(superAdminId, 'missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects invitation management for non-super-admins', async () => {
      userRepository.findById.mockResolvedValue(
        makeUser({ id: regularUserId, isSuperAdmin: false }),
      );

      await expect(adminUseCases.createInvitation(regularUserId)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(adminUseCases.listInvitations(regularUserId)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(adminUseCases.revokeInvitation(regularUserId, 'inv-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(invitationRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('users', () => {
    it('lists all users for super admin', async () => {
      mockSuperAdmin();
      const users = [makeUser({ id: 'u-1' }), makeUser({ id: 'u-2', email: 'b@example.com' })];
      userRepository.findAll.mockResolvedValue(users);

      await expect(adminUseCases.listUsers(superAdminId)).resolves.toEqual(users);
    });

    it('revokes approval for a regular user', async () => {
      const target = makeUser({ id: 'user-2', isApproved: true });
      userRepository.findById
        .mockResolvedValueOnce(makeSuperAdmin(superAdminId))
        .mockResolvedValueOnce(target);

      const result = await adminUseCases.revokeUserApproval(superAdminId, 'user-2');

      expect(result.isApproved).toBe(false);
      expect(userRepository.save).toHaveBeenCalledWith(target);
    });

    it('cannot revoke approval of a super admin', async () => {
      const target = makeSuperAdmin('admin-2');
      userRepository.findById
        .mockResolvedValueOnce(makeSuperAdmin(superAdminId))
        .mockResolvedValueOnce(target);

      await expect(
        adminUseCases.revokeUserApproval(superAdminId, 'admin-2'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(userRepository.save).not.toHaveBeenCalled();
    });

    it('returns 404 when revoking approval of an unknown user', async () => {
      userRepository.findById
        .mockResolvedValueOnce(makeSuperAdmin(superAdminId))
        .mockResolvedValueOnce(null);

      await expect(
        adminUseCases.revokeUserApproval(superAdminId, 'missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
