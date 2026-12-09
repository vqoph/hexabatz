import type { DocumentBibliography } from './bibliography';
import type { DocumentNoteRecord } from './notes';

export type UserRole = 'owner' | 'editor' | 'viewer';

export interface FixtureUser {
  id?: string;
  email: string;
  password: string;
  name?: string;
}

export interface FixtureDocument {
  id?: string;
  userEmail: string;
  title: string;
  author?: string;
  language?: string;
  /** Markdown body written to content.md (default empty) */
  body?: string;
  /**
   * Sidecar notes written to notes.json. Same `DocumentNoteRecord` shape as
   * production documents — cited from the body via `[N](note:id)` links.
   */
  notes?: DocumentNoteRecord[];
  /**
   * CSL-JSON bibliography written to biblio.json (distinct from notes).
   * Cited from the body via Pandoc `[@key]` markers.
   */
  biblio?: DocumentBibliography;
  revision?: number;
}

export interface FixtureMember {
  documentId: string;
  userEmail: string;
  role?: UserRole;
}

export interface LoadFixturesPayload {
  reset?: boolean;
  users?: FixtureUser[];
  documents?: FixtureDocument[];
  members?: FixtureMember[];
}

export interface LoadFixturesResult {
  users: Array<{ id: string; email: string }>;
  documents: Array<{ id: string; title: string; userEmail: string }>;
}
