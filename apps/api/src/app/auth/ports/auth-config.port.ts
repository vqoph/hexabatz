export abstract class AuthConfigPort {
  abstract getJwtSecret(): string;
  abstract getJwtExpiresInSeconds(): number;
  abstract getJwtRefreshExpiresInSeconds(): number;
  abstract getFrontBaseUrl(): string;
  abstract isGoogleAuthEnabled(): boolean;
  abstract getGoogleClientId(): string;
  abstract getGoogleClientSecret(): string;
  abstract getGoogleCallbackUrl(): string;
  /** Key used to encrypt Google refresh tokens at rest. */
  abstract getGoogleTokenEncryptionKey(): string;
  /** Mobile deep-link base for Google link callback (e.g. hexabatz://auth/google/link). */
  abstract getMobileGoogleLinkRedirectUrl(): string;
}
