import { BadRequestException } from '@nestjs/common';
import { Document } from '@/domain/entities/document.entity';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import type { CodexFile, DocumentBibliography, DocumentNoteRecord } from 'ts-shared';
import { documentListThumbnailFields } from './document-thumbnail';

export function parseIfMatchRevision(ifMatch?: string): number {
  if (!ifMatch || ifMatch.trim() === '') {
    throw new BadRequestException('If-Match header with revision is required');
  }
  const raw = ifMatch.trim().replace(/^W\//, '').replaceAll('"', '');
  const revision = Number.parseInt(raw, 10);
  if (!Number.isFinite(revision) || revision < 1) {
    throw new BadRequestException('If-Match must be a positive revision number');
  }
  return revision;
}

/** Max length for optional `X-Client-Id` (opaque tab/device id for events stream echo suppression). */
export const ACTOR_CLIENT_ID_MAX_LENGTH = 128;

/**
 * Soft-parse `X-Client-Id`: non-empty printable ASCII, max length.
 * Invalid / missing → undefined (payload omits `actorClientId`).
 */
export function parseActorClientIdHeader(header?: string): string | undefined {
  if (header === undefined) return undefined;
  const trimmed = header.trim();
  if (trimmed.length === 0 || trimmed.length > ACTOR_CLIENT_ID_MAX_LENGTH) {
    return undefined;
  }
  // Printable ASCII without spaces — UUID and similar opaque ids.
  if (!/^[\x21-\x7E]+$/.test(trimmed)) return undefined;
  return trimmed;
}

/** Parse `since` as ISO-8601 timestamp or opaque cursor (same ISO string). */
export function parseSinceCursor(since?: string): Date | undefined {
  if (!since || since.trim() === '') return undefined;
  const trimmed = since.trim();
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) {
    throw new BadRequestException(
      'since must be an ISO-8601 timestamp (or sync cursor encoding the same)',
    );
  }
  return new Date(ms);
}

/** Entity fields that must never appear on the wire as-is. */
const DOCUMENT_RESPONSE_OMIT = [
  'owner',
  'members',
  'listThumbnailLightKey',
  'listThumbnailDarkKey',
  'listPreviewInputHash',
  'publicShareToken',
] as const;

export function toDocumentResponse(
  document: Document,
  body?: string,
  notes?: DocumentNoteRecord[],
  codex?: CodexFile,
  biblio?: DocumentBibliography,
): Record<string, unknown> {
  const plain = { ...(document as object) } as Record<string, unknown>;
  for (const key of DOCUMENT_RESPONSE_OMIT) {
    delete plain[key];
  }

  return {
    ...plain,
    ownerId: document.owner?.id ?? null,
    pageCount: document.pageCount ?? 1,
    pageBreaks: document.pageBreaks ?? null,
    lockedBy: document.lockedBy ?? null,
    lockedAt: document.lockedAt ?? null,
    lockExpiresAt: document.lockExpiresAt ?? null,
    publicShareEnabled: document.publicShareEnabled === true,
    ...documentListThumbnailFields(document),
    body,
    notes,
    biblio,
    codex,
  };
}

export function toMemberResponse(member: DocumentMember): Record<string, unknown> {
  const { id, role, user } = member;
  const { id: userId, email: userEmail, name: userName } = user;
  return { id, role, userId, userEmail, userName };
}
