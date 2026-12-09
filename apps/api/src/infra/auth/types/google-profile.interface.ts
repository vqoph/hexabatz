export type GoogleOAuthClient = 'web' | 'mobile';

export type GoogleOAuthPurpose = 'login' | 'link';

/** Signed OAuth `state` payload. */
export interface GoogleOAuthState {
  purpose: GoogleOAuthPurpose;
  client: GoogleOAuthClient;
  /** Present when purpose === 'link' — Hexabatz user to attach Google to. */
  userId?: string;
  /**
   * Web-only: relative path to return to after linking (e.g. profile integrations).
   * Must be an allowlisted app path — never an absolute URL.
   */
  returnPath?: string;
  /**
   * Raw invitation token when starting Google login from an invite link.
   * Required for new account creation; ignored for existing users.
   */
  invitationToken?: string;
  /** Random nonce to bind the round-trip. */
  nonce: string;
}

export interface GoogleProfilePayload {
  googleId: string;
  email: string;
  name?: string;
  /** Present when Google returns a refresh token (offline access). */
  refreshToken?: string;
  accessToken?: string;
  scopes?: string;
  /** Parsed from OAuth state query param. */
  oauthState?: GoogleOAuthState;
}
