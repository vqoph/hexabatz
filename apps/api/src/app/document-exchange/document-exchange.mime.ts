import type { ExchangeFormat } from './ports/document-codec.port';

const MIME_BY_FORMAT: Record<ExchangeFormat, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  odt: 'application/vnd.oasis.opendocument.text',
  rtf: 'application/rtf',
  md: 'text/markdown; charset=utf-8',
  pdf: 'application/pdf',
  epub: 'application/epub+zip',
};

const EXTENSION_BY_FORMAT: Record<ExchangeFormat, string> = {
  docx: 'docx',
  odt: 'odt',
  rtf: 'rtf',
  md: 'md',
  pdf: 'pdf',
  epub: 'epub',
};

export function mimeTypeForFormat(format: ExchangeFormat): string {
  return MIME_BY_FORMAT[format];
}

export function extensionForFormat(format: ExchangeFormat): string {
  return EXTENSION_BY_FORMAT[format];
}

/** Safe ASCII filename stem for Content-Disposition. */
export function sanitizeFilenameStem(title: string): string {
  const trimmed = title.trim() || 'document';
  const ascii = trimmed
    .normalize('NFKD')
    .replace(/[^\w\s.-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return ascii.slice(0, 80) || 'document';
}
