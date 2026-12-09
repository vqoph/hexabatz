import { resolveApiUrl } from '@/lib/platform/api-url';
import type { CreateDocumentResponseDto } from './generated';

/** Formats supported by GET /api/documents/:id/export */
export type DocumentExportFormat = 'docx' | 'odt' | 'rtf' | 'md' | 'pdf' | 'epub';

/** Formats supported by POST /api/documents/import (multipart) */
export type DocumentImportFormat = 'docx' | 'odt' | 'rtf' | 'md';

const EXPORT_EXTENSIONS: Record<DocumentExportFormat, string> = {
  docx: '.docx',
  odt: '.odt',
  rtf: '.rtf',
  md: '.md',
  pdf: '.pdf',
  epub: '.epub',
};

/** Safe ASCII filename stem for `download=` / Content-Disposition fallbacks. */
export function sanitizeDownloadFilenameStem(title: string): string {
  const trimmed = title.trim() || 'document';
  const ascii = trimmed
    .normalize('NFKD')
    .replace(/[^\w\s.-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return ascii.slice(0, 80) || 'document';
}

const IMPORT_EXTENSIONS: Record<string, DocumentImportFormat> = {
  '.docx': 'docx',
  '.odt': 'odt',
  '.rtf': 'rtf',
  '.md': 'md',
  '.markdown': 'md',
};

function authFetchInit(init: RequestInit = {}): RequestInit {
  return {
    ...init,
    credentials: 'include',
  };
}

function filenameFromContentDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"+|"+$/g, ''));
    } catch {
      // fall through
    }
  }
  const plainMatch = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(header);
  const raw = (plainMatch?.[1] ?? plainMatch?.[2])?.trim();
  return raw && raw.length > 0 ? raw : fallback;
}

/** Trigger a browser download from a Blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export type ExportDocumentFileOptions = {
  /** Used when Content-Disposition is missing (e.g. CORS not exposing it). */
  title?: string;
};

/**
 * Export a document via the API and return the file blob + suggested filename.
 * Thin helper until Wave 3 RTK codegen covers these endpoints.
 */
export async function exportDocumentFile(
  documentId: string,
  format: DocumentExportFormat,
  options: ExportDocumentFileOptions = {},
): Promise<{ blob: Blob; filename: string }> {
  const url = resolveApiUrl(
    `/api/documents/${encodeURIComponent(documentId)}/export?format=${format}`,
  );
  const response = await fetch(
    url,
    authFetchInit({
      method: 'GET',
      cache: 'no-store',
    }),
  );
  if (!response.ok) {
    throw new Error(`Document export failed (${response.status})`);
  }
  // Prefer arrayBuffer so binary formats (docx/pdf/…) are never decoded as text.
  const buffer = await response.arrayBuffer();
  const contentType = response.headers.get('Content-Type') || 'application/octet-stream';
  const blob = new Blob([buffer], { type: contentType });
  const fallbackStem = sanitizeDownloadFilenameStem(options.title ?? 'document');
  const filename = filenameFromContentDisposition(
    response.headers.get('Content-Disposition'),
    `${fallbackStem}${EXPORT_EXTENSIONS[format]}`,
  );
  return { blob, filename };
}

/**
 * Detect importable format from a file name.
 * Returns `'hexabatz'` for the lossless client package (`.hexabatz` or legacy
 * `.monkeytype`); `null` if unsupported.
 */
export function detectDocumentImportKind(file: File): DocumentImportFormat | 'hexabatz' | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.hexabatz') || name.endsWith('.monkeytype')) return 'hexabatz';
  const dot = name.lastIndexOf('.');
  if (dot < 0) return null;
  const ext = name.slice(dot);
  return IMPORT_EXTENSIONS[ext] ?? null;
}

/**
 * Import a document file via multipart POST /api/documents/import?format=.
 * Expects the same response shape as createDocument (document + accessToken).
 */
export async function importDocumentFile(file: File): Promise<CreateDocumentResponseDto> {
  const kind = detectDocumentImportKind(file);
  if (!kind || kind === 'hexabatz') {
    throw new Error('Unsupported import format');
  }

  const form = new FormData();
  form.append('file', file);

  const response = await fetch(
    resolveApiUrl(`/api/documents/import?format=${encodeURIComponent(kind)}`),
    authFetchInit({
      method: 'POST',
      body: form,
    }),
  );
  if (!response.ok) {
    throw new Error(`Document import failed (${response.status})`);
  }
  return (await response.json()) as CreateDocumentResponseDto;
}

/** Accept attribute for the new-document import file picker. */
export const DOCUMENT_IMPORT_ACCEPT = [
  '.hexabatz',
  '.monkeytype', // legacy Phase-0 archives (read-only)
  '.docx',
  '.odt',
  '.rtf',
  '.md',
  '.markdown',
  'application/json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text',
  'application/rtf',
  'text/rtf',
  'text/markdown',
  'text/x-markdown',
].join(',');
