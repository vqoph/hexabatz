import type { GoogleDocListItem, GoogleSyncDirection, GoogleSyncItemResult } from '@/store/store';
import type { useTranslations } from '@/i18n/hooks';

export const DIRECTIONS: GoogleSyncDirection[] = ['newest', 'google_to_app', 'app_to_google'];

export function formatDate(iso: string | undefined, locale: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function defaultDirection(doc: GoogleDocListItem): GoogleSyncDirection {
  return doc.direction ?? 'newest';
}

export function syncErrorMessage(err: unknown, fallback: string): string {
  if (
    err &&
    typeof err === 'object' &&
    'data' in err &&
    err.data &&
    typeof err.data === 'object' &&
    'message' in err.data &&
    typeof (err.data as { message?: unknown }).message === 'string'
  ) {
    return (err.data as { message: string }).message;
  }
  return fallback;
}

export const GOOGLE_REAUTH_REQUIRED = 'GOOGLE_REAUTH_REQUIRED';

export function isGoogleReauthRequiredError(err: unknown): boolean {
  if (!err || typeof err !== 'object' || !('data' in err)) return false;
  const data = err.data;
  if (!data || typeof data !== 'object') return false;
  return (data as { code?: unknown }).code === GOOGLE_REAUTH_REQUIRED;
}

type TranslateFn = ReturnType<typeof useTranslations>;

export function summarizeSyncResults(results: GoogleSyncItemResult[], t: TranslateFn): string {
  const created = results.filter((r) => r.action === 'created').length;
  const imported = results.filter((r) => r.action === 'imported').length;
  const exported = results.filter((r) => r.action === 'exported').length;
  const noop = results.filter((r) => r.action === 'noop').length;

  const summaryParts: string[] = [];
  if (created > 0) {
    summaryParts.push(t('googleDocs.actionCreated', { count: created }));
  }
  if (imported > 0) {
    summaryParts.push(t('googleDocs.actionImported', { count: imported }));
  }
  if (exported > 0) {
    summaryParts.push(t('googleDocs.actionExported', { count: exported }));
  }
  if (noop > 0) {
    summaryParts.push(t('googleDocs.actionNoop', { count: noop }));
  }
  return summaryParts.join(', ') || String(results.length);
}

export function resolveDirection(
  doc: GoogleDocListItem,
  directions: Record<string, GoogleSyncDirection>,
): GoogleSyncDirection {
  const requested = directions[doc.id] ?? defaultDirection(doc);
  if (requested === 'app_to_google' && !doc.linkedDocumentId) {
    return 'newest';
  }
  return requested;
}
