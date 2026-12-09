import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import {
  GoogleOAuthClient,
  GoogleOAuthPurpose,
  GoogleOAuthState,
} from './types/google-profile.interface';

const STATE_VERSION = 1;

interface SignedStateEnvelope {
  v: number;
  payload: GoogleOAuthState;
  sig: string;
}

function signPayload(payloadJson: string, secret: string): string {
  return createHmac('sha256', secret).update(payloadJson).digest('base64url');
}

/** Allowed post-link landing paths on the web app (open-redirect safe). */
export const GOOGLE_LINK_RETURN_PATHS = ['/profile/integrations', '/integrations/google'] as const;

export type GoogleLinkReturnPath = (typeof GOOGLE_LINK_RETURN_PATHS)[number];

const DOCUMENT_RETURN_PATH =
  /^\/documents\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type GoogleDocumentEditorReturnPath = `/documents/${string}`;

export type SanitizedGoogleLinkReturnPath = GoogleLinkReturnPath | GoogleDocumentEditorReturnPath;

export function sanitizeGoogleLinkReturnPath(
  value: string | undefined,
): SanitizedGoogleLinkReturnPath | undefined {
  if (!value) return undefined;
  if ((GOOGLE_LINK_RETURN_PATHS as readonly string[]).includes(value)) {
    return value as GoogleLinkReturnPath;
  }
  if (DOCUMENT_RETURN_PATH.test(value)) {
    return value as GoogleDocumentEditorReturnPath;
  }
  return undefined;
}

export function createGoogleOAuthState(
  purpose: GoogleOAuthPurpose,
  client: GoogleOAuthClient,
  secret: string,
  userId?: string,
  returnPath?: string,
  invitationToken?: string,
): string {
  const payload: GoogleOAuthState = {
    purpose,
    client,
    userId,
    returnPath: sanitizeGoogleLinkReturnPath(returnPath),
    invitationToken: invitationToken || undefined,
    nonce: randomBytes(16).toString('hex'),
  };
  const payloadJson = JSON.stringify(payload);
  const envelope: SignedStateEnvelope = {
    v: STATE_VERSION,
    payload,
    sig: signPayload(payloadJson, secret),
  };
  return Buffer.from(JSON.stringify(envelope), 'utf8').toString('base64url');
}

export function parseGoogleOAuthState(
  state: string | undefined,
  secret: string,
): GoogleOAuthState | undefined {
  if (!state) return undefined;
  try {
    const raw = Buffer.from(state, 'base64url').toString('utf8');
    const envelope = JSON.parse(raw) as SignedStateEnvelope;
    if (envelope.v !== STATE_VERSION || !envelope.payload || !envelope.sig) {
      return undefined;
    }
    const payloadJson = JSON.stringify(envelope.payload);
    const expected = signPayload(payloadJson, secret);
    const a = Buffer.from(expected);
    const b = Buffer.from(envelope.sig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return undefined;
    }
    return envelope.payload;
  } catch {
    return undefined;
  }
}
