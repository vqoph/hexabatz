/**
 * Portable Hexabatz document package for instance-to-instance transfer.
 * Contains body + notes + meta, plus optional Codex (no history, ACL, share, or thumbnails).
 *
 * Export / build write `hexabatz-document` + `.hexabatz`. Parse / import still accept the
 * legacy `monkeytype-document` format and `.monkeytype` extension (read-only).
 */

import {
  isCodexCardColor,
  normalizeCodexFileTags,
  type CodexCard,
  type CodexFile,
  type CodexLayer,
  type CodexRelation,
} from './codex';
import { normalizeDocumentEditorAddons, type DocumentEditorAddons } from './editor-addons';
import { DOCUMENT_PAGE_FORMAT_PRESETS, type DocumentPageLayout } from './page-layout';
import type { DocumentNoteRecord } from './notes';
import { DOCUMENT_TYPOGRAPHY_IDS, type DocumentTypographyId } from './typography';
import type { DocumentType } from './document-type';

export const DOCUMENT_PACKAGE_FORMAT = 'hexabatz-document' as const;
/** Legacy Phase-0 / pre-rename package format — accepted by parse only. */
export const LEGACY_DOCUMENT_PACKAGE_FORMAT = 'monkeytype-document' as const;
export const DOCUMENT_PACKAGE_VERSION = 1 as const;
export const DOCUMENT_PACKAGE_EXTENSION = '.hexabatz' as const;
/** Legacy extension — accepted by import UI only. */
export const LEGACY_DOCUMENT_PACKAGE_EXTENSION = '.monkeytype' as const;

const ACCEPTED_DOCUMENT_PACKAGE_FORMATS = [
  DOCUMENT_PACKAGE_FORMAT,
  LEGACY_DOCUMENT_PACKAGE_FORMAT,
] as const;

const DOCUMENT_TYPES: readonly DocumentType[] = ['plain', 'publication', 'poem'] as const;
const CODEX_LAYERS: readonly CodexLayer[] = ['fabula', 'sjuzhet'] as const;

export type DocumentPackageDocumentV1 = {
  title: string;
  author?: string;
  language?: string;
  typography?: DocumentTypographyId;
  documentType?: DocumentType;
  pageLayout?: DocumentPageLayout;
  editorAddons?: DocumentEditorAddons;
  body: string;
  notes: DocumentNoteRecord[];
  /** Optional Codex sidecar (cards + relations). Omitted when empty / unsupported. */
  codex?: CodexFile;
};

export type DocumentPackageV1 = {
  format: typeof DOCUMENT_PACKAGE_FORMAT;
  version: typeof DOCUMENT_PACKAGE_VERSION;
  exportedAt: string;
  document: DocumentPackageDocumentV1;
};

export class DocumentPackageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DocumentPackageError';
  }
}

export function buildDocumentPackage(document: DocumentPackageDocumentV1): DocumentPackageV1 {
  return {
    format: DOCUMENT_PACKAGE_FORMAT,
    version: DOCUMENT_PACKAGE_VERSION,
    exportedAt: new Date().toISOString(),
    document: {
      title: document.title,
      ...(document.author !== undefined ? { author: document.author } : {}),
      ...(document.language !== undefined ? { language: document.language } : {}),
      ...(document.typography !== undefined ? { typography: document.typography } : {}),
      ...(document.documentType !== undefined ? { documentType: document.documentType } : {}),
      ...(document.pageLayout !== undefined ? { pageLayout: document.pageLayout } : {}),
      ...(document.editorAddons !== undefined ? { editorAddons: document.editorAddons } : {}),
      body: document.body,
      notes: document.notes,
      ...(document.codex !== undefined ? { codex: document.codex } : {}),
    },
  };
}

export function serializeDocumentPackage(pkg: DocumentPackageV1): string {
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

/** Parse and structurally validate a package JSON string or object. */
export function parseDocumentPackage(raw: unknown): DocumentPackageV1 {
  const value = typeof raw === 'string' ? parseJson(raw) : raw;
  if (!isPlainObject(value)) {
    throw new DocumentPackageError('Package must be a JSON object');
  }

  if (
    typeof value.format !== 'string' ||
    !(ACCEPTED_DOCUMENT_PACKAGE_FORMATS as readonly string[]).includes(value.format)
  ) {
    throw new DocumentPackageError(
      `Unsupported package format (expected ${DOCUMENT_PACKAGE_FORMAT} or ${LEGACY_DOCUMENT_PACKAGE_FORMAT})`,
    );
  }

  if (value.version !== DOCUMENT_PACKAGE_VERSION) {
    throw new DocumentPackageError(
      `Unsupported package version (expected ${DOCUMENT_PACKAGE_VERSION})`,
    );
  }

  if (typeof value.exportedAt !== 'string' || value.exportedAt.length === 0) {
    throw new DocumentPackageError('Package exportedAt must be a non-empty string');
  }

  if (!isPlainObject(value.document)) {
    throw new DocumentPackageError('Package document must be an object');
  }

  const doc = value.document;
  if (typeof doc.title !== 'string' || doc.title.trim().length === 0) {
    throw new DocumentPackageError('Document title is required');
  }
  if (typeof doc.body !== 'string') {
    throw new DocumentPackageError('Document body must be a string');
  }
  if (!Array.isArray(doc.notes)) {
    throw new DocumentPackageError('Document notes must be an array');
  }

  const notes = doc.notes.map((note, index) => parseNote(note, index));

  const result: DocumentPackageDocumentV1 = {
    title: doc.title.trim().slice(0, 255),
    body: doc.body,
    notes,
  };

  if (doc.author !== undefined) {
    if (typeof doc.author !== 'string') {
      throw new DocumentPackageError('Document author must be a string');
    }
    result.author = doc.author.slice(0, 255);
  }

  if (doc.language !== undefined) {
    if (typeof doc.language !== 'string') {
      throw new DocumentPackageError('Document language must be a string');
    }
    result.language = doc.language.slice(0, 10);
  }

  if (doc.typography !== undefined) {
    if (
      typeof doc.typography !== 'string' ||
      !(DOCUMENT_TYPOGRAPHY_IDS as readonly string[]).includes(doc.typography)
    ) {
      throw new DocumentPackageError('Document typography is invalid');
    }
    result.typography = doc.typography as DocumentTypographyId;
  }

  if (doc.documentType !== undefined) {
    if (
      typeof doc.documentType !== 'string' ||
      !(DOCUMENT_TYPES as readonly string[]).includes(doc.documentType)
    ) {
      throw new DocumentPackageError('Document type is invalid');
    }
    result.documentType = doc.documentType as DocumentType;
  }

  if (doc.pageLayout !== undefined) {
    result.pageLayout = parsePageLayout(doc.pageLayout);
  }

  if (doc.editorAddons !== undefined) {
    result.editorAddons = normalizeDocumentEditorAddons(doc.editorAddons);
  }

  if (doc.codex !== undefined) {
    result.codex = parseCodex(doc.codex);
  }

  return {
    format: DOCUMENT_PACKAGE_FORMAT,
    version: DOCUMENT_PACKAGE_VERSION,
    exportedAt: value.exportedAt,
    document: result,
  };
}

/** Safe filename stem from a title (no extension). */
export function documentPackageFileStem(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80)
    .trim();
  return cleaned.length > 0 ? cleaned : 'document';
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new DocumentPackageError('Package is not valid JSON');
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseNote(raw: unknown, index: number): DocumentNoteRecord {
  if (!isPlainObject(raw)) {
    throw new DocumentPackageError(`Note at index ${index} must be an object`);
  }
  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    throw new DocumentPackageError(`Note at index ${index} requires id`);
  }
  if (typeof raw.body !== 'string') {
    throw new DocumentPackageError(`Note at index ${index} requires body`);
  }
  if (typeof raw.createdAt !== 'string' || raw.createdAt.length === 0) {
    throw new DocumentPackageError(`Note at index ${index} requires createdAt`);
  }
  if (typeof raw.updatedAt !== 'string' || raw.updatedAt.length === 0) {
    throw new DocumentPackageError(`Note at index ${index} requires updatedAt`);
  }

  return {
    id: raw.id,
    body: raw.body,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function parsePageLayout(raw: unknown): DocumentPageLayout {
  if (!isPlainObject(raw)) {
    throw new DocumentPackageError('Document pageLayout must be an object');
  }
  if (
    typeof raw.preset !== 'string' ||
    !(DOCUMENT_PAGE_FORMAT_PRESETS as readonly string[]).includes(raw.preset)
  ) {
    throw new DocumentPackageError('Document pageLayout preset is invalid');
  }

  const layout: DocumentPageLayout = {
    preset: raw.preset as DocumentPageLayout['preset'],
  };

  for (const key of [
    'widthMm',
    'heightMm',
    'marginTopMm',
    'marginBottomMm',
    'marginLeftMm',
    'marginRightMm',
    'bodySizePt',
  ] as const) {
    if (raw[key] !== undefined) {
      if (typeof raw[key] !== 'number' || !Number.isFinite(raw[key])) {
        throw new DocumentPackageError(`Document pageLayout.${key} must be a number`);
      }
      layout[key] = raw[key];
    }
  }

  return layout;
}

function parseCodex(raw: unknown): CodexFile {
  if (!isPlainObject(raw)) {
    throw new DocumentPackageError('Document codex must be an object');
  }
  if (!Array.isArray(raw.cards)) {
    throw new DocumentPackageError('Document codex.cards must be an array');
  }
  if (!Array.isArray(raw.relations)) {
    throw new DocumentPackageError('Document codex.relations must be an array');
  }

  const cards = raw.cards.map((card, index) => parseCodexCard(card, index));
  const relations = raw.relations.map((relation, index) => parseCodexRelation(relation, index));

  return normalizeCodexFileTags({ cards, relations });
}

function parseCodexCard(raw: unknown, index: number): CodexCard {
  if (!isPlainObject(raw)) {
    throw new DocumentPackageError(`Codex card at index ${index} must be an object`);
  }
  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    throw new DocumentPackageError(`Codex card at index ${index} requires id`);
  }
  if (typeof raw.title !== 'string') {
    throw new DocumentPackageError(`Codex card at index ${index} requires title`);
  }
  if (typeof raw.body !== 'string') {
    throw new DocumentPackageError(`Codex card at index ${index} requires body`);
  }
  if (typeof raw.createdAt !== 'string' || raw.createdAt.length === 0) {
    throw new DocumentPackageError(`Codex card at index ${index} requires createdAt`);
  }
  if (typeof raw.updatedAt !== 'string' || raw.updatedAt.length === 0) {
    throw new DocumentPackageError(`Codex card at index ${index} requires updatedAt`);
  }

  const card: CodexCard = {
    id: raw.id,
    title: raw.title,
    body: raw.body,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };

  if (raw.kind !== undefined) {
    if (typeof raw.kind !== 'string') {
      throw new DocumentPackageError(`Codex card at index ${index} kind must be a string`);
    }
    card.kind = raw.kind;
  }

  if (raw.layer !== undefined) {
    if (typeof raw.layer !== 'string' || !(CODEX_LAYERS as readonly string[]).includes(raw.layer)) {
      throw new DocumentPackageError(`Codex card at index ${index} layer is invalid`);
    }
    card.layer = raw.layer as CodexLayer;
  }

  if (raw.tags !== undefined) {
    if (!Array.isArray(raw.tags) || raw.tags.some((tag) => typeof tag !== 'string')) {
      throw new DocumentPackageError(`Codex card at index ${index} tags must be a string array`);
    }
    card.tags = raw.tags as string[];
  }

  if (raw.color !== undefined) {
    if (typeof raw.color !== 'string' || !isCodexCardColor(raw.color)) {
      throw new DocumentPackageError(`Codex card at index ${index} color is invalid`);
    }
    card.color = raw.color;
  }

  if (raw.position !== undefined) {
    if (!isPlainObject(raw.position)) {
      throw new DocumentPackageError(`Codex card at index ${index} position must be an object`);
    }
    if (
      typeof raw.position.x !== 'number' ||
      !Number.isFinite(raw.position.x) ||
      typeof raw.position.y !== 'number' ||
      !Number.isFinite(raw.position.y)
    ) {
      throw new DocumentPackageError(
        `Codex card at index ${index} position.x and position.y must be numbers`,
      );
    }
    card.position = { x: raw.position.x, y: raw.position.y };
  }

  if (raw.order !== undefined) {
    if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) {
      throw new DocumentPackageError(`Codex card at index ${index} order must be a number`);
    }
    card.order = raw.order;
  }

  if (raw.fabulaOrder !== undefined) {
    if (typeof raw.fabulaOrder !== 'number' || !Number.isFinite(raw.fabulaOrder)) {
      throw new DocumentPackageError(`Codex card at index ${index} fabulaOrder must be a number`);
    }
    card.fabulaOrder = raw.fabulaOrder;
  }

  return card;
}

function parseCodexRelation(raw: unknown, index: number): CodexRelation {
  if (!isPlainObject(raw)) {
    throw new DocumentPackageError(`Codex relation at index ${index} must be an object`);
  }
  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    throw new DocumentPackageError(`Codex relation at index ${index} requires id`);
  }
  if (typeof raw.sourceId !== 'string' || raw.sourceId.length === 0) {
    throw new DocumentPackageError(`Codex relation at index ${index} requires sourceId`);
  }
  if (typeof raw.targetId !== 'string' || raw.targetId.length === 0) {
    throw new DocumentPackageError(`Codex relation at index ${index} requires targetId`);
  }

  const relation: CodexRelation = {
    id: raw.id,
    sourceId: raw.sourceId,
    targetId: raw.targetId,
  };

  if (raw.label !== undefined) {
    if (typeof raw.label !== 'string') {
      throw new DocumentPackageError(`Codex relation at index ${index} label must be a string`);
    }
    relation.label = raw.label;
  }

  return relation;
}
