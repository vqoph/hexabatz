import { useEffect, useRef, useState } from 'react';
import type { DocumentOutline } from 'ts-shared';
import { DocumentOutlineCache } from './documentOutlineCache';

const EMPTY_OUTLINE: DocumentOutline = { headings: [] };

/**
 * Keeps a WASM-parsed outline in sync with markdown. When `active` is false,
 * returns an empty outline without parsing (e.g. collapsed sidebar).
 */
export function useDocumentOutline(markdown: string, active: boolean): DocumentOutline {
  const cacheRef = useRef<DocumentOutlineCache | undefined>(undefined);
  if (cacheRef.current === undefined) {
    cacheRef.current = new DocumentOutlineCache();
  }
  const [outline, setOutline] = useState<DocumentOutline>(EMPTY_OUTLINE);

  useEffect(() => {
    if (!active) return;
    cacheRef.current!.sync(markdown);
    setOutline({ headings: [...cacheRef.current!.outline.headings] });
    // Full sync when becoming active; incremental updates use the markdown effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- active-only sync
  }, [active]);

  useEffect(() => {
    if (!active) return;
    cacheRef.current!.update(markdown);
    setOutline({ headings: [...cacheRef.current!.outline.headings] });
  }, [markdown, active]);

  return active ? outline : EMPTY_OUTLINE;
}
