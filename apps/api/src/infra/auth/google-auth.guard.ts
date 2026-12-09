import { ExecutionContext, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { GOOGLE_OAUTH_SCOPES } from '@/app/auth/google-oauth.constants';
import { createGoogleOAuthState } from './google-oauth-state';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: AuthConfigPort) {
    super({ session: false });
  }

  override getAuthenticateOptions(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      query?: { client?: string; code?: string; invite?: string };
    }>();
    // Callback exchange — do not invent a new OAuth state
    if (req.query?.code) {
      return { session: false };
    }
    const client = req.query?.client === 'mobile' ? 'mobile' : 'web';
    const invitationToken =
      typeof req.query?.invite === 'string' && req.query.invite.length > 0
        ? req.query.invite
        : undefined;
    const state = createGoogleOAuthState(
      'login',
      client,
      this.config.getJwtSecret(),
      undefined,
      undefined,
      invitationToken,
    );
    return {
      session: false,
      scope: [...GOOGLE_OAUTH_SCOPES],
      accessType: 'offline',
      prompt: 'select_account',
      state,
    };
  }

  override canActivate(context: ExecutionContext) {
    if (!this.config.isGoogleAuthEnabled()) {
      throw new ServiceUnavailableException('Google authentication is not configured');
    }
    return super.canActivate(context);
  }
}
