import type { DocumentResponseDto } from '@/store/api/generated';
import type { GoogleSyncDirection } from '@/store/store';

export type ViewMode = 'grid' | 'list';

export const SYNC_DIRECTIONS: GoogleSyncDirection[] = ['newest', 'google_to_app', 'app_to_google'];

export function matchesSearch(document: DocumentResponseDto, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    document.title.toLowerCase().includes(q) ||
    (document.author?.toLowerCase().includes(q) ?? false) ||
    (document.bodyExcerpt?.toLowerCase().includes(q) ?? false)
  );
}

export function sortByLastModifiedDesc(a: DocumentResponseDto, b: DocumentResponseDto): number {
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
}

export function formatUpdatedAt(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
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
