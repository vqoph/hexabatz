import { useEffect } from 'react';
import { PRODUCT_NAME } from 'ts-shared';

/** Sets the browser tab title; restores the previous title on unmount. */
export function useBrowserDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    const previous = document.title;
    const trimmed = title?.trim();
    document.title = trimmed ? `${trimmed} · ${PRODUCT_NAME}` : PRODUCT_NAME;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
