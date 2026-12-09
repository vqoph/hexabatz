import type { DocumentType } from 'ts-shared';
import type { ExchangeMeta } from '@/app/document-exchange';

/** Drive `appProperties` key prefix (values max 124 bytes each). */
export const GOOGLE_DRIVE_META_KEY_PREFIX = 'mtMeta';

export type GoogleDriveStoredDocumentMeta = ExchangeMeta;

type CompactStoredMeta = {
  v: 1;
  t?: string;
  p?: unknown;
  e?: unknown;
  l?: string;
  a?: string;
  d?: string;
};

const CHUNK_SIZE = 124;

export function serializeGoogleDriveDocumentMeta(
  meta: GoogleDriveStoredDocumentMeta,
): Record<string, string> {
  const compact: CompactStoredMeta = { v: 1 };
  if (meta.typography !== undefined) compact.t = meta.typography;
  if (meta.pageLayout !== undefined) compact.p = meta.pageLayout;
  if (meta.editorAddons !== undefined) compact.e = meta.editorAddons;
  if (meta.language !== undefined) compact.l = meta.language;
  if (meta.author !== undefined) compact.a = meta.author;
  if (meta.documentType !== undefined) compact.d = meta.documentType;

  const json = JSON.stringify(compact);
  const props: Record<string, string> = {};
  for (let i = 0; i * CHUNK_SIZE < json.length; i += 1) {
    props[`${GOOGLE_DRIVE_META_KEY_PREFIX}${i}`] = json.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
  }
  return props;
}

export function deserializeGoogleDriveDocumentMeta(
  appProperties: Record<string, string> | null | undefined,
): GoogleDriveStoredDocumentMeta | null {
  if (!appProperties) return null;

  const chunks: string[] = [];
  for (let i = 0; ; i += 1) {
    const part = appProperties[`${GOOGLE_DRIVE_META_KEY_PREFIX}${i}`];
    if (part === undefined) break;
    chunks.push(part);
  }
  if (chunks.length === 0) return null;

  let parsed: CompactStoredMeta;
  try {
    parsed = JSON.parse(chunks.join('')) as CompactStoredMeta;
  } catch {
    return null;
  }
  if (parsed.v !== 1) return null;

  const out: GoogleDriveStoredDocumentMeta = {};
  if (parsed.t !== undefined) out.typography = parsed.t as ExchangeMeta['typography'];
  if (parsed.p !== undefined) out.pageLayout = parsed.p as ExchangeMeta['pageLayout'];
  if (parsed.e !== undefined) out.editorAddons = parsed.e as ExchangeMeta['editorAddons'];
  if (parsed.l !== undefined) out.language = parsed.l;
  if (parsed.a !== undefined) out.author = parsed.a;
  if (parsed.d !== undefined) out.documentType = parsed.d as DocumentType;
  return out;
}

/** Strip Hexabatz meta chunks from Drive appProperties before writing a new payload. */
export function stripGoogleDriveDocumentMetaKeys(
  appProperties: Record<string, string> | null | undefined,
): Record<string, string> {
  if (!appProperties) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(appProperties)) {
    if (!key.startsWith(GOOGLE_DRIVE_META_KEY_PREFIX)) {
      out[key] = value;
    }
  }
  return out;
}

export function mergeStoredMetaIntoExchangeMeta(
  meta: ExchangeMeta,
  stored: GoogleDriveStoredDocumentMeta | null,
): ExchangeMeta {
  if (!stored) return meta;
  return {
    ...meta,
    ...(stored.author !== undefined ? { author: stored.author } : {}),
    ...(stored.language !== undefined ? { language: stored.language } : {}),
    ...(stored.typography !== undefined ? { typography: stored.typography } : {}),
    ...(stored.pageLayout !== undefined ? { pageLayout: stored.pageLayout } : {}),
    ...(stored.editorAddons !== undefined ? { editorAddons: stored.editorAddons } : {}),
    ...(stored.documentType !== undefined ? { documentType: stored.documentType } : {}),
  };
}

export function googleDriveStoredMetaFromExchange(exchange: {
  meta: ExchangeMeta;
}): GoogleDriveStoredDocumentMeta {
  const { meta } = exchange;
  return {
    ...(meta.author !== undefined ? { author: meta.author } : {}),
    ...(meta.language !== undefined ? { language: meta.language } : {}),
    ...(meta.typography !== undefined ? { typography: meta.typography } : {}),
    ...(meta.pageLayout !== undefined ? { pageLayout: meta.pageLayout } : {}),
    ...(meta.editorAddons !== undefined ? { editorAddons: meta.editorAddons } : {}),
    ...(meta.documentType !== undefined ? { documentType: meta.documentType } : {}),
  };
}
