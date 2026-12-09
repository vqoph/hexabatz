import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile, VerifyCallback } from 'passport-google-oauth20';
import type { Request } from 'express';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { GoogleProfilePayload } from './types/google-profile.interface';
import { GOOGLE_OAUTH_SCOPES } from '@/app/auth/google-oauth.constants';
import { parseGoogleOAuthState } from './google-oauth-state';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly authConfig: AuthConfigPort) {
    super({
      clientID: authConfig.getGoogleClientId() || 'not-configured',
      clientSecret: authConfig.getGoogleClientSecret() || 'not-configured',
      callbackURL: authConfig.getGoogleCallbackUrl(),
      scope: [...GOOGLE_OAUTH_SCOPES],
      passReqToCallback: true,
    });
  }

  validate(
    req: Request,
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new UnauthorizedException('Google account has no email'), undefined);
      return;
    }

    const stateParam = typeof req.query?.state === 'string' ? req.query.state : undefined;
    const oauthState = parseGoogleOAuthState(stateParam, this.authConfig.getJwtSecret());

    const scopeHeader = req.query?.scope;
    const scopes = typeof scopeHeader === 'string' ? scopeHeader : GOOGLE_OAUTH_SCOPES.join(' ');

    const payload: GoogleProfilePayload = {
      googleId: profile.id,
      email,
      name: profile.displayName || undefined,
      accessToken: accessToken || undefined,
      refreshToken: refreshToken || undefined,
      scopes,
      oauthState,
    };

    done(null, payload);
  }
}
