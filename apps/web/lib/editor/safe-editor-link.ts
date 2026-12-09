/** Schemes allowed for markdown / TipTap links in the document editor. */
export const SAFE_LINK_PROTOCOLS = ['http', 'https', 'mailto', 'tel', 'note'] as const;

const UNSAFE_SCHEME_RE = /^(javascript|data|vbscript|file):/i;

export function isNoteLinkHref(raw: string | null | undefined): raw is `note:${string}` {
  return typeof raw === 'string' && raw.startsWith('note:');
}

export function noteIdFromHref(href: string): string | null {
  if (!isNoteLinkHref(href)) return null;
  const id = href.slice('note:'.length).trim();
  return id.length > 0 ? id : null;
}

/** In-DOM hash for note citations — matches chapter endnote row `id` (avoids `note:` on iOS). */
export const DOCUMENT_ENDNOTE_LINK_HASH_PREFIX = '#document-endnote-';

export function documentEndnoteLinkHash(noteId: string): string {
  return `${DOCUMENT_ENDNOTE_LINK_HASH_PREFIX}${noteId}`;
}

export function noteIdFromDocumentEndnoteHash(href: string): string | null {
  if (!href.startsWith(DOCUMENT_ENDNOTE_LINK_HASH_PREFIX)) return null;
  const id = href.slice(DOCUMENT_ENDNOTE_LINK_HASH_PREFIX.length).trim();
  return id.length > 0 ? id : null;
}

/** Resolve note id from a rendered citation control (span or legacy anchor). */
export function noteIdFromNoteLinkElement(element: HTMLElement): string | null {
  const dataId = element.getAttribute('data-note-id')?.trim();
  if (dataId) return dataId;
  if (element instanceof HTMLAnchorElement) {
    return noteIdFromNoteLinkAnchor(element);
  }
  return null;
}

export function noteIdFromNoteLinkAnchor(anchor: HTMLAnchorElement): string | null {
  const dataId = anchor.getAttribute('data-note-id')?.trim();
  if (dataId) return dataId;
  const href = anchor.getAttribute('href');
  if (!href) return null;
  return noteIdFromHref(href) ?? noteIdFromDocumentEndnoteHash(href);
}

/**
 * Returns a trimmed href if it uses a safe scheme (or a relative/path-like URL
 * without a scheme). Rejects `javascript:`, `data:`, etc.
 */
export function sanitizeEditorLinkHref(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const href = raw.trim();
  if (!href) return null;
  if (UNSAFE_SCHEME_RE.test(href)) return null;

  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
      const url = new URL(href);
      const protocol = url.protocol.replace(/:$/, '').toLowerCase();
      if (!(SAFE_LINK_PROTOCOLS as readonly string[]).includes(protocol)) {
        return null;
      }
      return href;
    }
  } catch {
    return null;
  }

  return href;
}

export function isSafeEditorLinkHref(raw: string | null | undefined): boolean {
  return sanitizeEditorLinkHref(raw) !== null;
}
