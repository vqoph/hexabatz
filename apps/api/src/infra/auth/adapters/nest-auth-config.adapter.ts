import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';

@Injectable()
export class NestAuthConfigAdapter extends AuthConfigPort {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  getJwtSecret(): string {
    return this.configService.getOrThrow<string>('jwt.secret');
  }

  getJwtExpiresInSeconds(): number {
    return this.configService.get<number>('jwt.expiresIn') ?? 3600;
  }

  getJwtRefreshExpiresInSeconds(): number {
    return this.configService.get<number>('jwt.refreshExpiresIn') ?? 604800;
  }

  getFrontBaseUrl(): string {
    return this.configService.get<string>('frontUrls.base') || 'http://localhost:3000';
  }

  isGoogleAuthEnabled(): boolean {
    const clientId = this.configService.get<string>('google.clientId');
    const clientSecret = this.configService.get<string>('google.clientSecret');
    return Boolean(clientId && clientSecret);
  }

  getGoogleClientId(): string {
    return this.configService.get<string>('google.clientId') || '';
  }

  getGoogleClientSecret(): string {
    return this.configService.get<string>('google.clientSecret') || '';
  }

  getGoogleCallbackUrl(): string {
    return (
      this.configService.get<string>('google.callbackUrl') ||
      'http://localhost:3001/api/auth/google/callback'
    );
  }

  getGoogleTokenEncryptionKey(): string {
    return this.configService.get<string>('google.tokenEncryptionKey') || this.getJwtSecret();
  }

  getMobileGoogleLinkRedirectUrl(): string {
    return (
      this.configService.get<string>('google.mobileLinkRedirectUrl') ||
      'hexabatz://auth/google/link'
    );
  }
}
