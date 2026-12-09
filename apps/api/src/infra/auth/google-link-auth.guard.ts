import {
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { GOOGLE_OAUTH_SCOPES } from '@/app/auth/google-oauth.constants';
import { createGoogleOAuthState } from './google-oauth-state';
import { CurrentUserPayload } from './types/current-user-payload.interface';

/**
 * Starts Google OAuth for linking Drive/Docs to an already-authenticated user.
 * Expects JwtAuthGuard (or query accessToken) to have populated req.user first.
 */
@Injectable()
export class GoogleLinkAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: AuthConfigPort) {
    super({ session: false });
  }

  override getAuthenticateOptions(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      user?: CurrentUserPayload;
      query?: { client?: string; returnPath?: string };
    }>();
    const user = req.user;
    if (!user?.userId) {
      throw new UnauthorizedException('Authentication required to link Google');
    }
    const client = req.query?.client === 'mobile' ? 'mobile' : 'web';
    const state = createGoogleOAuthState(
      'link',
      client,
      this.config.getJwtSecret(),
      user.userId,
      req.query?.returnPath,
    );
    return {
      session: false,
      scope: [...GOOGLE_OAUTH_SCOPES],
      accessType: 'offline',
      prompt: 'consent',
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
