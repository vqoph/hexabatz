import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { AuthUseCases } from './auth.use-cases';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { SessionRepositoryPort } from '@/app/session/ports/session.repository.port';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';
import { InvitationRepositoryPort } from '@/app/invitation/ports/invitation.repository.port';
import { AuthTokenPort } from './ports/auth-token.port';
import { AuthConfigPort } from './ports/auth-config.port';
import { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';
import { GoogleTokenCipherPort } from './ports/google-token-cipher.port';
import { User } from '@/domain/entities/user.entity';
import { Invitation } from '@/domain/entities/invitation.entity';
import { hashInvitationToken } from '@/app/auth/invitation-token';

const RAW_TOKEN = 'test-invite-token';
const TOKEN_HASH = hashInvitationToken(RAW_TOKEN);

function makeInvitation(overrides: Partial<Invitation> = {}): Invitation {
  const invitation = new Invitation();
  invitation.id = overrides.id ?? 'inv-1';
  invitation.tokenHash = overrides.tokenHash ?? TOKEN_HASH;
  invitation.createdByUserId = overrides.createdByUserId ?? 'admin-1';
  invitation.expiresAt = overrides.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000);
  invitation.usedAt = overrides.usedAt ?? null;
  invitation.usedByUserId = overrides.usedByUserId ?? null;
  invitation.revokedAt = overrides.revokedAt ?? null;
  invitation.createdAt = overrides.createdAt ?? new Date();
  return invitation;
}

function makeUser(overrides: Partial<User> = {}): User {
  const user = new User();
  user.id = overrides.id ?? 'user-1';
  user.email = overrides.email ?? 'new@example.com';
  user.name = overrides.name;
  user.password = overrides.password;
  user.googleId = overrides.googleId;
  user.isApproved = overrides.isApproved ?? true;
  user.isSuperAdmin = overrides.isSuperAdmin ?? false;
  return user;
}

describe('AuthUseCases invitations', () => {
  let authUseCases: AuthUseCases;
  let userRepository: jest.Mocked<
    Pick<UserRepositoryPort, 'findByEmail' | 'findByGoogleId' | 'create' | 'save'>
  >;
  let invitationRepository: jest.Mocked<
    Pick<InvitationRepositoryPort, 'findByTokenHash' | 'markUsed'>
  >;
  let sessionRepository: jest.Mocked<Pick<SessionRepositoryPort, 'create'>>;
  let documentMemberRepository: jest.Mocked<Pick<DocumentMemberRepositoryPort, 'findByUserId'>>;
  let tokenService: jest.Mocked<Pick<AuthTokenPort, 'sign'>>;
  let config: jest.Mocked<
    Pick<
      AuthConfigPort,
      'getJwtSecret' | 'getJwtExpiresInSeconds' | 'getJwtRefreshExpiresInSeconds'
    >
  >;
  let hasher: jest.Mocked<Pick<PasswordHasherPort, 'hash'>>;
  let googleTokenCipher: jest.Mocked<Pick<GoogleTokenCipherPort, 'encrypt'>>;

  beforeEach(() => {
    userRepository = {
      findByEmail: jest.fn(),
      findByGoogleId: jest.fn(),
      create: jest.fn(),
      save: jest.fn(async (user: User) => user),
    };
    invitationRepository = {
      findByTokenHash: jest.fn(),
      markUsed: jest.fn(async (invitation: Invitation, _usedByUserId: string) => invitation),
    };
    sessionRepository = {
      create: jest.fn(),
    };
    documentMemberRepository = {
      findByUserId: jest.fn().mockResolvedValue([]),
    };
    tokenService = {
      sign: jest.fn().mockReturnValue('access-token'),
    };
    config = {
      getJwtSecret: jest.fn().mockReturnValue('secret'),
      getJwtExpiresInSeconds: jest.fn().mockReturnValue(3600),
      getJwtRefreshExpiresInSeconds: jest.fn().mockReturnValue(86400),
    };
    hasher = {
      hash: jest.fn().mockResolvedValue('hashed-password'),
    };
    googleTokenCipher = {
      encrypt: jest.fn((value: string) => `enc:${value}`),
    };

    authUseCases = new AuthUseCases(
      userRepository as unknown as UserRepositoryPort,
      sessionRepository as unknown as SessionRepositoryPort,
      documentMemberRepository as unknown as DocumentMemberRepositoryPort,
      invitationRepository as unknown as InvitationRepositoryPort,
      tokenService as unknown as AuthTokenPort,
      config as unknown as AuthConfigPort,
      hasher as unknown as PasswordHasherPort,
      googleTokenCipher as unknown as GoogleTokenCipherPort,
    );
  });

  describe('getInvitation', () => {
    it('returns expiresAt for a valid invitation', async () => {
      const invitation = makeInvitation();
      invitationRepository.findByTokenHash.mockResolvedValue(invitation);

      await expect(authUseCases.getInvitation(RAW_TOKEN)).resolves.toEqual({
        expiresAt: invitation.expiresAt,
      });
      expect(invitationRepository.findByTokenHash).toHaveBeenCalledWith(TOKEN_HASH);
    });

    it('returns 404 when invitation is unknown', async () => {
      invitationRepository.findByTokenHash.mockResolvedValue(null);

      await expect(authUseCases.getInvitation(RAW_TOKEN)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns 410 when invitation is expired, used, or revoked', async () => {
      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ expiresAt: new Date(Date.now() - 1000) }),
      );
      await expect(authUseCases.getInvitation(RAW_TOKEN)).rejects.toBeInstanceOf(GoneException);

      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ usedAt: new Date() }),
      );
      await expect(authUseCases.getInvitation(RAW_TOKEN)).rejects.toBeInstanceOf(GoneException);

      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ revokedAt: new Date() }),
      );
      await expect(authUseCases.getInvitation(RAW_TOKEN)).rejects.toBeInstanceOf(GoneException);
    });
  });

  describe('register', () => {
    it('rejects registration without an invitation token', async () => {
      await expect(
        authUseCases.register({
          email: 'new@example.com',
          password: 'password123',
          invitationToken: '',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
      expect(invitationRepository.markUsed).not.toHaveBeenCalled();
    });

    it('creates an approved user and consumes a valid invitation', async () => {
      const invitation = makeInvitation();
      const created = makeUser({ id: 'created-1', isApproved: true });
      invitationRepository.findByTokenHash.mockResolvedValue(invitation);
      userRepository.findByEmail.mockResolvedValue(null);
      userRepository.create.mockResolvedValue(created);

      const user = await authUseCases.register({
        email: 'new@example.com',
        password: 'password123',
        name: 'New User',
        invitationToken: RAW_TOKEN,
      });

      expect(hasher.hash).toHaveBeenCalledWith('password123');
      expect(userRepository.create).toHaveBeenCalledWith({
        email: 'new@example.com',
        password: 'hashed-password',
        name: 'New User',
        isApproved: true,
        isSuperAdmin: false,
      });
      expect(invitationRepository.markUsed).toHaveBeenCalledWith(invitation, 'created-1');
      expect(user.isApproved).toBe(true);
    });

    it('rejects expired invitations', async () => {
      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(
        authUseCases.register({
          email: 'new@example.com',
          password: 'password123',
          invitationToken: RAW_TOKEN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
    });

    it('rejects revoked invitations', async () => {
      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ revokedAt: new Date() }),
      );

      await expect(
        authUseCases.register({
          email: 'new@example.com',
          password: 'password123',
          invitationToken: RAW_TOKEN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
    });

    it('rejects already used invitations', async () => {
      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ usedAt: new Date(), usedByUserId: 'other-user' }),
      );

      await expect(
        authUseCases.register({
          email: 'new@example.com',
          password: 'password123',
          invitationToken: RAW_TOKEN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
    });

    it('rejects unknown invitation tokens', async () => {
      invitationRepository.findByTokenHash.mockResolvedValue(null);

      await expect(
        authUseCases.register({
          email: 'new@example.com',
          password: 'password123',
          invitationToken: RAW_TOKEN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('loginWithGoogle (new account)', () => {
    it('does not create a user without an invitation', async () => {
      userRepository.findByGoogleId.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue(null);

      await expect(
        authUseCases.loginWithGoogle({
          googleId: 'google-1',
          email: 'new@example.com',
          name: 'Google User',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
      expect(invitationRepository.markUsed).not.toHaveBeenCalled();
      expect(sessionRepository.create).not.toHaveBeenCalled();
    });

    it('creates an approved user and consumes the invitation', async () => {
      const invitation = makeInvitation();
      const created = makeUser({
        id: 'created-g1',
        email: 'new@example.com',
        googleId: 'google-1',
        isApproved: true,
      });
      userRepository.findByGoogleId.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue(null);
      invitationRepository.findByTokenHash.mockResolvedValue(invitation);
      userRepository.create.mockResolvedValue(created);

      const result = await authUseCases.loginWithGoogle({
        googleId: 'google-1',
        email: 'new@example.com',
        name: 'Google User',
        invitationToken: RAW_TOKEN,
      });

      expect(userRepository.create).toHaveBeenCalledWith({
        email: 'new@example.com',
        googleId: 'google-1',
        name: 'Google User',
        isApproved: true,
        isSuperAdmin: false,
      });
      expect(invitationRepository.markUsed).toHaveBeenCalledWith(invitation, 'created-g1');
      expect(result.user.isApproved).toBe(true);
      expect(result.accessToken).toBe('access-token');
      expect(sessionRepository.create).toHaveBeenCalled();
    });

    it('rejects Google signup with an expired invitation', async () => {
      userRepository.findByGoogleId.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue(null);
      invitationRepository.findByTokenHash.mockResolvedValue(
        makeInvitation({ expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(
        authUseCases.loginWithGoogle({
          googleId: 'google-1',
          email: 'new@example.com',
          invitationToken: RAW_TOKEN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(userRepository.create).not.toHaveBeenCalled();
    });

    it('allows existing Google users to sign in without an invitation', async () => {
      const existing = makeUser({
        id: 'existing-1',
        googleId: 'google-1',
        isApproved: true,
      });
      userRepository.findByGoogleId.mockResolvedValue(existing);

      const result = await authUseCases.loginWithGoogle({
        googleId: 'google-1',
        email: 'existing@example.com',
      });

      expect(invitationRepository.findByTokenHash).not.toHaveBeenCalled();
      expect(userRepository.create).not.toHaveBeenCalled();
      expect(result.user.id).toBe('existing-1');
    });
  });
});

describe('AuthUseCases Google link', () => {
  let authUseCases: AuthUseCases;
  let userRepository: jest.Mocked<Pick<UserRepositoryPort, 'findById' | 'findByGoogleId' | 'save'>>;
  let googleTokenCipher: jest.Mocked<Pick<GoogleTokenCipherPort, 'encrypt' | 'decrypt'>>;

  beforeEach(() => {
    userRepository = {
      findById: jest.fn(),
      findByGoogleId: jest.fn(),
      save: jest.fn(async (user: User) => user),
    };
    googleTokenCipher = {
      encrypt: jest.fn((value: string) => `enc:${value}`),
      decrypt: jest.fn(),
    };
    authUseCases = new AuthUseCases(
      userRepository as unknown as UserRepositoryPort,
      {} as SessionRepositoryPort,
      {} as DocumentMemberRepositoryPort,
      {} as InvitationRepositoryPort,
      {} as AuthTokenPort,
      {} as AuthConfigPort,
      {} as PasswordHasherPort,
      googleTokenCipher as unknown as GoogleTokenCipherPort,
    );
  });

  it('refuses linking a Google identity already held by another user', async () => {
    const current = new User();
    current.id = 'writer-1';
    current.email = 'writer@example.com';
    current.password = 'hash';

    const holder = new User();
    holder.id = 'admin-1';
    holder.email = 'admin@hexabatz.local';
    holder.googleId = 'google-abc';

    userRepository.findById.mockResolvedValue(current);
    userRepository.findByGoogleId.mockResolvedValue(holder);

    await expect(
      authUseCases.linkGoogleAccount('writer-1', {
        googleId: 'google-abc',
        email: 'person@gmail.com',
        refreshToken: 'refresh-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('clears an orphan googleId for password users (half-linked after invalidation)', async () => {
    const user = new User();
    user.id = 'admin-1';
    user.email = 'admin@hexabatz.local';
    user.password = 'hash';
    user.googleId = 'google-abc';
    user.googleRefreshToken = null;
    user.googleLinkedAt = null;

    userRepository.findById.mockResolvedValue(user);

    await authUseCases.unlinkGoogle('admin-1');

    expect(user.googleId).toBeNull();
    expect(userRepository.save).toHaveBeenCalledWith(user);
  });

  it('reports half-linked password accounts as linked so Disconnect is available', async () => {
    const user = new User();
    user.id = 'admin-1';
    user.email = 'admin@hexabatz.local';
    user.password = 'hash';
    user.googleId = 'google-abc';

    userRepository.findById.mockResolvedValue(user);

    await expect(authUseCases.getGoogleLinkStatus('admin-1')).resolves.toEqual({
      linked: true,
      email: 'admin@hexabatz.local',
    });
  });

  it('still rejects unlink when there is no Google state at all', async () => {
    const user = new User();
    user.id = 'user-1';
    user.email = 'user@example.com';
    user.password = 'hash';

    userRepository.findById.mockResolvedValue(user);

    await expect(authUseCases.unlinkGoogle('user-1')).rejects.toBeInstanceOf(BadRequestException);
  });
});
