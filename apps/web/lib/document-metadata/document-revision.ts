/**
 * Read the document revision from PUT response headers (`X-Document-Revision`
 * preferred, else quoted/plain `ETag`). Used when the body has no revision
 * (e.g. PUT /codex returns only the Codex sidecar).
 */
export function revisionFromResponseHeaders(
  headers: { get(name: string): string | null } | null | undefined,
): number | null {
  if (!headers) return null;
  const fromRevisionHeader = parseRevisionHeaderValue(headers.get('X-Document-Revision'));
  if (fromRevisionHeader !== null) return fromRevisionHeader;
  return parseRevisionHeaderValue(headers.get('ETag'));
}

function parseRevisionHeaderValue(raw: string | null): number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const unquoted =
    trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2
      ? trimmed.slice(1, -1)
      : trimmed;
  const revision = Number(unquoted);
  return Number.isInteger(revision) && revision >= 0 ? revision : null;
}
