import { createHash, randomBytes } from 'crypto';

const TOKEN_BYTES = 32;

/** Generate a URL-safe raw invitation token (never persist this value). */
export function generateInvitationToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/** SHA-256 hex digest of a raw invitation token for storage and lookup. */
export function hashInvitationToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/** Create a raw token and its hash in one step for invitation creation. */
export function createInvitationTokenPair(): { rawToken: string; tokenHash: string } {
  const rawToken = generateInvitationToken();
  return { rawToken, tokenHash: hashInvitationToken(rawToken) };
}
