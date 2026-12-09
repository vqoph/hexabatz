import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  DocumentBibliography,
  DocumentNoteRecord,
  DocumentNotesFile,
  FixtureUser,
} from 'ts-shared';
import { normalizeBibliography } from 'ts-shared';
import { stableFixtureId } from './ids';
import { FIXTURES_DIR, fixturePath } from './paths';

export const LONG_DOC_FIXTURE = 'long-doc-500p';
export const SHORT_BOOK_NOTES_FIXTURE = 'short-book-notes';
export const DOCUMENT_HISTORY_FIXTURE = 'document-history';
/** Pandoc-like editor round-trip stems under `corpus/editor-roundtrip/`. */
export const PANDOC_FIXTURE_PREFIX = 'editor-roundtrip/pandoc-';

export type FixtureMeta = {
  title?: string;
  language?: string;
  id?: string;
  /** Document owner seeded with this corpus (CLI / default seed path). */
  user?: FixtureUser;
  /**
   * Extra accounts (e.g. non-member reader for public-share tests).
   * Seeded alongside the owner; not added as document members unless
   * `members` is set.
   */
  users?: FixtureUser[];
  /**
   * Optional memberships after seed. `documentId` may be omitted to mean
   * this fixture's stable document id.
   */
  members?: Array<{
    userEmail: string;
    role?: 'owner' | 'editor' | 'viewer';
    documentId?: string;
  }>;
};

export type NamedFixture = {
  /** File stem relative to FIXTURES_DIR, without `.md` (e.g. `long-doc-500p`). */
  name: string;
  markdownPath: string;
  notesPath: string;
  biblioPath: string;
  body: string;
  notes: DocumentNoteRecord[];
  biblio: DocumentBibliography;
  title: string;
  language: string;
  id: string;
};

export function normalizeFixtureName(name: string): string {
  let stem = name.trim();
  if (stem.toLowerCase().endsWith('.notes.json')) {
    stem = stem.slice(0, -'.notes.json'.length);
  } else if (stem.toLowerCase().endsWith('.biblio.json')) {
    stem = stem.slice(0, -'.biblio.json'.length);
  } else if (stem.toLowerCase().endsWith('.meta.json')) {
    stem = stem.slice(0, -'.meta.json'.length);
  } else if (stem.toLowerCase().endsWith('.md')) {
    stem = stem.slice(0, -3);
  }
  return stem.replace(/\\/g, '/').replace(/^\.?\//, '');
}

function readMetaFile(stem: string): FixtureMeta {
  const metaPath = fixturePath(`${stem}.meta.json`);
  if (!fs.existsSync(metaPath)) return {};
  const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as FixtureMeta;
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function readFixtureMeta(stem: string): FixtureMeta {
  return readMetaFile(normalizeFixtureName(stem));
}

function titleFromMarkdown(body: string, name: string): string {
  const heading = body.match(/^#\s+(.+)$/m);
  if (heading?.[1]) return heading[1].trim();
  return name;
}

function readNotesSidecar(markdownPath: string): DocumentNoteRecord[] {
  const sidecarPath = markdownPath.replace(/\.md$/i, '.notes.json');
  if (!fs.existsSync(sidecarPath)) return [];
  const parsed = JSON.parse(fs.readFileSync(sidecarPath, 'utf8')) as DocumentNotesFile;
  return Array.isArray(parsed.notes) ? parsed.notes : [];
}

function readBiblioSidecar(markdownPath: string): DocumentBibliography {
  const sidecarPath = markdownPath.replace(/\.md$/i, '.biblio.json');
  if (!fs.existsSync(sidecarPath)) return [];
  const parsed: unknown = JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
  return normalizeBibliography(parsed);
}

export function unknownFixtureError(name: string): Error {
  const available = listNamedFixtures();
  const listing =
    available.length > 0
      ? available.map((item) => `  ${item}`).join('\n')
      : '  (none found under FIXTURES_DIR)';
  return new Error(`Unknown fixture "${name}". Available fixtures:\n${listing}`);
}

/**
 * Seedable fixture stems: top-level `corpus/*.md`, plus
 * `editor-roundtrip/pandoc-*.md` (Pandoc example pack). Other round-trip
 * goldens stay unit-test-only.
 */
export function listNamedFixtures(): string[] {
  if (!fs.existsSync(FIXTURES_DIR)) {
    return [];
  }
  const topLevel = fs
    .readdirSync(FIXTURES_DIR, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() && !entry.name.startsWith('.') && entry.name.toLowerCase().endsWith('.md'),
    )
    .map((entry) => entry.name.slice(0, -3));

  const roundtripDir = path.join(FIXTURES_DIR, 'editor-roundtrip');
  const pandoc: string[] = [];
  if (fs.existsSync(roundtripDir)) {
    for (const entry of fs.readdirSync(roundtripDir, { withFileTypes: true })) {
      if (
        !entry.isFile() ||
        entry.name.startsWith('.') ||
        !entry.name.toLowerCase().endsWith('.md')
      ) {
        continue;
      }
      const stem = entry.name.slice(0, -3);
      if (stem.startsWith('pandoc-')) {
        pandoc.push(`editor-roundtrip/${stem}`);
      }
    }
  }

  return [...topLevel, ...pandoc].sort();
}

/** @deprecated Use `listNamedFixtures`. */
export const listFixtures = listNamedFixtures;

/**
 * Resolve a fixture by file stem (`long-doc-500p`).
 * Nested paths like `editor-roundtrip/minimal` still resolve for tests.
 */
export function readNamedFixture(name: string, options?: { title?: string }): NamedFixture {
  const stem = normalizeFixtureName(name);
  const markdownPath = fixturePath(`${stem}.md`);
  if (!fs.existsSync(markdownPath)) {
    throw unknownFixtureError(name);
  }
  const body = fs.readFileSync(markdownPath, 'utf8');
  const notes = readNotesSidecar(markdownPath);
  const biblio = readBiblioSidecar(markdownPath);
  const meta = readMetaFile(stem);
  const title =
    options?.title ??
    (typeof meta.title === 'string' && meta.title.trim()
      ? meta.title.trim()
      : titleFromMarkdown(body, path.basename(stem)));
  const language =
    typeof meta.language === 'string' && meta.language.trim() ? meta.language.trim() : 'en';
  const id = typeof meta.id === 'string' && meta.id.trim() ? meta.id.trim() : stableFixtureId(stem);
  return {
    name: stem,
    markdownPath,
    notesPath: markdownPath.replace(/\.md$/i, '.notes.json'),
    biblioPath: markdownPath.replace(/\.md$/i, '.biblio.json'),
    body,
    notes,
    biblio,
    title,
    language,
    id,
  };
}

/** @deprecated Use `readNamedFixture`. */
export const resolveFixture = readNamedFixture;

export type ResolvedFixture = NamedFixture;

function metaTitle(stem: string, fallback: string): string {
  const title = readMetaFile(stem).title;
  return typeof title === 'string' && title.trim() ? title.trim() : fallback;
}

export const LONG_DOC_FIXTURE_TITLE = metaTitle(LONG_DOC_FIXTURE, 'Long doc perf (500p)');
export const SHORT_BOOK_NOTES_FIXTURE_TITLE = metaTitle(
  SHORT_BOOK_NOTES_FIXTURE,
  'The Harbor Ledger',
);
export const DOCUMENT_HISTORY_FIXTURE_TITLE = metaTitle(
  DOCUMENT_HISTORY_FIXTURE,
  'Document History Smoke',
);
