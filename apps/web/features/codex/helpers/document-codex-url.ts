export function documentPath(documentId: string): string {
  return `/documents/${documentId}`;
}

export function documentCodexPath(documentId: string, options?: { full?: boolean }): string {
  const base = `/documents/${documentId}/codex`;
  return options?.full ? `${base}?full=1` : base;
}

export function isDocumentCodexPath(pathname: string, documentId: string): boolean {
  const base = `/documents/${documentId}/codex`;
  return pathname === base || pathname === `${base}/`;
}

export function isCodexFullQuery(searchParams: URLSearchParams): boolean {
  return searchParams.get('full') === '1';
}
