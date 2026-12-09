import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
  GoneException,
} from '@nestjs/common';
import { randomUUID, randomBytes, createHash } from 'crypto';
import { User } from '@/domain/entities/user.entity';
import { Invitation } from '@/domain/entities/invitation.entity';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { SessionRepositoryPort } from '@/app/session/ports/session.repository.port';
import { InvitationRepositoryPort } from '@/app/invitation/ports/invitation.repository.port';
import { AuthTokenPort, TokenPayload } from './ports/auth-token.port';
import { AuthConfigPort } from './ports/auth-config.port';
import { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';
import { UserRole } from '@/domain/enums/user-role';
import { GoogleTokenCipherPort } from './ports/google-token-cipher.port';
import { GOOGLE_OAUTH_SCOPES } from './google-oauth.constants';
import { hashInvitationToken } from '@/app/auth/invitation-token';

export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
  invitationToken: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface GoogleProfileInput {
  googleId: string;
  email: string;
  name?: string;
  refreshToken?: string;
  scopes?: string;
  /** Raw invite token from OAuth state; required when creating a new account. */
  invitationToken?: string;
}

export type InvitationPublicResult = {
  expiresAt: Date;
};

export type AuthTokensResult = {
  accessToken: string;
  refreshToken: string;
  user: User;
};

export type GoogleLinkStatus = {
  linked: boolean;
  email?: string;
};

@Injectable()
export class AuthUseCases {
  constructor(
    private readonly userRepository: UserRepositoryPort,
    private readonly sessionRepository: SessionRepositoryPort,
    private readonly documentMemberRepository: DocumentMemberRepositoryPort,
    private readonly invitationRepository: InvitationRepositoryPort,
    private readonly tokenService: AuthTokenPort,
    private readonly config: AuthConfigPort,
    private readonly hasher: PasswordHasherPort,
    private readonly googleTokenCipher: GoogleTokenCipherPort,
  ) {}

  /**
   * Public lookup for the register page: returns expiry when the invite is still valid.
   * 404 if unknown; 410 if expired, used, or revoked.
   */
  async getInvitation(rawToken: string): Promise<InvitationPublicResult> {
    const invitation = await this.invitationRepository.findByTokenHash(
      hashInvitationToken(rawToken),
    );
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }
    if (!invitation.isValid()) {
      throw new GoneException('Invitation is no longer valid');
    }
    return { expiresAt: invitation.expiresAt };
  }

  async register(input: RegisterInput): Promise<User> {
    const invitation = await this.requireValidInvitation(input.invitationToken);

    const existingUser = await this.userRepository.findByEmail(input.email);
    if (existingUser) throw new ConflictException('Email already exists');

    const hashedPassword = await this.hasher.hash(input.password);
    const user = await this.userRepository.create({
      email: input.email,
      password: hashedPassword,
      name: input.name,
      isApproved: true,
      isSuperAdmin: false,
    });

    await this.invitationRepository.markUsed(invitation, user.id);
    return user;
  }

  async login(input: LoginInput): Promise<AuthTokensResult> {
    const user = await this.userRepository.findByEmail(input.email);
    if (!user?.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.hasher.compare(input.password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    this.assertApproved(user);

    return this.issueTokens(user);
  }

  /**
   * Find or create a user from a verified Google profile, then issue JWT tokens.
   * Links Google to an existing email/password account when emails match.
   * New account creation requires a valid invitation (consumed on success).
   * Existing users sign in without an invite.
   * When a refresh token is present, stores it as Drive/Docs link automatically.
   */
  async loginWithGoogle(profile: GoogleProfileInput): Promise<AuthTokensResult> {
    if (!profile.email) {
      throw new UnauthorizedException('Google account has no email');
    }

    let user = await this.userRepository.findByGoogleId(profile.googleId);

    if (!user) {
      user = await this.userRepository.findByEmail(profile.email);
      if (user) {
        user.googleId = profile.googleId;
        if (!user.name && profile.name) {
          user.name = profile.name;
        }
        await this.userRepository.save(user);
      } else {
        const invitation = await this.requireValidInvitation(profile.invitationToken);
        user = await this.userRepository.create({
          email: profile.email,
          googleId: profile.googleId,
          name: profile.name,
          isApproved: true,
          isSuperAdmin: false,
        });
        await this.invitationRepository.markUsed(invitation, user.id);
      }
    }

    if (profile.refreshToken) {
      await this.storeGoogleTokens(user, profile);
    }

    this.assertApproved(user);

    return this.issueTokens(user);
  }

  /**
   * Attach Google identity + Drive/Docs tokens to an already-authenticated user.
   * Refuses if googleId is already linked to a different account.
   */
  async linkGoogleAccount(userId: string, profile: GoogleProfileInput): Promise<User> {
    if (!profile.email) {
      throw new UnauthorizedException('Google account has no email');
    }
    if (!profile.refreshToken) {
      throw new BadRequestException(
        'Google did not return a refresh token. Revoke app access in Google Account settings and try again with consent.',
      );
    }

    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const existingByGoogle = await this.userRepository.findByGoogleId(profile.googleId);
    if (existingByGoogle && existingByGoogle.id !== userId) {
      throw new ConflictException('This Google account is already linked to another user');
    }

    user.googleId = profile.googleId;
    if (!user.name && profile.name) {
      user.name = profile.name;
    }
    await this.storeGoogleTokens(user, profile);
    return user;
  }

  async getGoogleLinkStatus(userId: string): Promise<GoogleLinkStatus> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const hasDriveLink = Boolean(user.googleRefreshToken && user.googleLinkedAt);
    // Password accounts may keep googleId after token invalidation. Treat that
    // as linked so the UI offers Disconnect and the identity can be freed.
    const linked = hasDriveLink || Boolean(user.googleId && user.password);

    return {
      linked,
      email: linked ? user.email : undefined,
    };
  }

  /**
   * Clear Google Drive/Docs tokens. Optionally clear googleId when the user
   * still has a password (so they can keep signing in). Google-only accounts
   * keep googleId so login continues to work.
   *
   * Also accepts a half-linked state (googleId set after token invalidation,
   * with no refresh token). That state still exclusively claims the Google
   * identity for login/`linkGoogleAccount`, so password users must be able
   * to clear it — otherwise another account can never link the same Google.
   */
  async unlinkGoogle(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const hasGoogleState = Boolean(user.googleId || user.googleRefreshToken || user.googleLinkedAt);
    if (!hasGoogleState) {
      throw new BadRequestException('Google is not linked');
    }

    user.googleRefreshToken = null;
    user.googleScopes = null;
    user.googleLinkedAt = null;

    if (user.password) {
      user.googleId = null;
    }

    await this.userRepository.save(user);
  }

  /** Decrypt stored refresh token for Google API calls. */
  async getDecryptedGoogleRefreshToken(userId: string): Promise<string> {
    const user = await this.userRepository.findById(userId);
    if (!user?.googleRefreshToken) {
      throw new BadRequestException('Google is not linked');
    }
    return this.googleTokenCipher.decrypt(user.googleRefreshToken);
  }

  /**
   * Clear a dead Google refresh token without unlinking document links or googleId.
   * Used when Google returns invalid_grant so the user can reconnect.
   */
  async invalidateGoogleRefreshToken(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (!user.googleRefreshToken && !user.googleLinkedAt) return;

    user.googleRefreshToken = null;
    user.googleScopes = null;
    user.googleLinkedAt = null;
    await this.userRepository.save(user);
  }

  async refresh(refreshToken: string): Promise<AuthTokensResult> {
    const refreshTokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const session = await this.sessionRepository.findByRefreshTokenHash(refreshTokenHash);
    if (!session?.user) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = session.user as User;
    this.assertApproved(user);

    const expiresInSeconds = this.config.getJwtExpiresInSeconds();
    const refreshExpiresInSeconds = this.config.getJwtRefreshExpiresInSeconds();
    const jti = randomUUID();
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
    const newRefreshToken = randomBytes(32).toString('hex');
    const newRefreshTokenHash = createHash('sha256').update(newRefreshToken).digest('hex');
    const refreshExpiresAt = new Date(Date.now() + refreshExpiresInSeconds * 1000);

    const rolesByDocumentId = await this.getRolesByDocumentId(user.id);

    const accessToken = this.tokenService.sign(
      {
        sub: user.id,
        email: user.email,
        jti,
        rolesByDocumentId,
        isSuperAdmin: user.isSuperAdmin === true,
      } as TokenPayload,
      this.config.getJwtSecret(),
      expiresInSeconds,
    );

    await this.sessionRepository.updateForRefresh(
      session,
      jti,
      expiresAt,
      newRefreshTokenHash,
      refreshExpiresAt,
    );

    return { accessToken, refreshToken: newRefreshToken, user };
  }

  async refreshAccessToken(userId: string, email: string, jti: string): Promise<string> {
    const expiresInSeconds = this.config.getJwtExpiresInSeconds();
    const rolesByDocumentId = await this.getRolesByDocumentId(userId);
    const user = await this.userRepository.findById(userId);

    return this.tokenService.sign(
      {
        sub: userId,
        email: email,
        jti,
        rolesByDocumentId,
        isSuperAdmin: user?.isSuperAdmin === true,
      } as TokenPayload,
      this.config.getJwtSecret(),
      expiresInSeconds,
    );
  }

  async logout(jti: string): Promise<void> {
    await this.sessionRepository.deleteByJti(jti);
  }

  private async storeGoogleTokens(user: User, profile: GoogleProfileInput): Promise<void> {
    if (!profile.refreshToken) return;
    user.googleRefreshToken = this.googleTokenCipher.encrypt(profile.refreshToken);
    user.googleScopes = profile.scopes || [...GOOGLE_OAUTH_SCOPES].join(' ');
    user.googleLinkedAt = new Date();
    await this.userRepository.save(user);
  }

  private assertApproved(user: User): void {
    if (!user.isApproved) {
      throw new ForbiddenException('Account pending approval by a super admin');
    }
  }

  /** Resolve a raw invite token to a still-valid Invitation, or 403. */
  private async requireValidInvitation(rawToken: string | undefined): Promise<Invitation> {
    if (!rawToken) {
      throw new ForbiddenException('A valid invitation is required');
    }
    const invitation = await this.invitationRepository.findByTokenHash(
      hashInvitationToken(rawToken),
    );
    if (!invitation?.isValid()) {
      throw new ForbiddenException('Invitation is invalid or has expired');
    }
    return invitation;
  }

  private async issueTokens(user: User): Promise<AuthTokensResult> {
    const expiresInSeconds = this.config.getJwtExpiresInSeconds();
    const refreshExpiresInSeconds = this.config.getJwtRefreshExpiresInSeconds();
    const jti = randomUUID();
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);

    const rolesByDocumentId = await this.getRolesByDocumentId(user.id);

    const accessToken = this.tokenService.sign(
      {
        sub: user.id,
        email: user.email,
        jti,
        rolesByDocumentId,
        isSuperAdmin: user.isSuperAdmin === true,
      } as TokenPayload,
      this.config.getJwtSecret(),
      expiresInSeconds,
    );

    const refreshToken = randomBytes(32).toString('hex');
    const refreshTokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const refreshExpiresAt = new Date(Date.now() + refreshExpiresInSeconds * 1000);

    await this.sessionRepository.create(user.id, jti, expiresAt, {
      refreshTokenHash,
      refreshExpiresAt,
    });

    return { accessToken, refreshToken, user };
  }

  private async getRolesByDocumentId(userId: string): Promise<Record<string, UserRole>> {
    const members = await this.documentMemberRepository.findByUserId(userId);
    const rolesByDocumentId: Record<string, UserRole> = {};
    members.forEach((m) => {
      rolesByDocumentId[m.document.id] = m.role;
    });
    return rolesByDocumentId;
  }
}
