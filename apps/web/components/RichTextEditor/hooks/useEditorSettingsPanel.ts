import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { DocumentSettingsTabId } from '@/components/DocumentSettings/types';

/**
 * Settings panel open state. Returning from a Google OAuth link (`?linked=1`) opens it on the
 * sync tab, then strips the flag from the URL.
 */
export function useEditorSettingsPanel(documentId: string) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const oauthLinked = searchParams.get('linked') === '1' && Boolean(documentId);
  const [isOpen, setIsOpen] = useState(oauthLinked);
  const [initialTab, setInitialTab] = useState<DocumentSettingsTabId | undefined>(
    oauthLinked ? 'sync' : undefined,
  );

  useEffect(() => {
    if (!oauthLinked) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('linked');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [oauthLinked, searchParams, router, pathname]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => {
    setIsOpen(false);
    setInitialTab(undefined);
  }, []);

  return { isOpen, initialTab, open, close };
}
