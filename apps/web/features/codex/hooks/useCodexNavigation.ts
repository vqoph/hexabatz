import { useCallback, useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  documentCodexPath,
  documentPath,
  isCodexFullQuery,
  isDocumentCodexPath,
} from '../helpers/document-codex-url';

type UseCodexNavigationParams = {
  documentId: string;
  canHaveCodex: boolean;
  setExpandedCardId: (nextId: string | null) => void;
};

export function useCodexNavigation({
  documentId,
  canHaveCodex,
  setExpandedCardId,
}: UseCodexNavigationParams) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const codexOpen = canHaveCodex && isDocumentCodexPath(pathname, documentId);
  const fullspace = codexOpen && isCodexFullQuery(searchParams);

  useEffect(() => {
    if (canHaveCodex) return;
    if (!isDocumentCodexPath(pathname, documentId)) return;
    router.replace(documentPath(documentId));
  }, [canHaveCodex, documentId, pathname, router]);

  const setCodexOpen = useCallback(
    (open: boolean) => {
      if (!canHaveCodex) return;
      if (open) {
        router.push(documentCodexPath(documentId, { full: fullspace }));
        return;
      }
      setExpandedCardId(null);
      router.push(documentPath(documentId));
    },
    [canHaveCodex, documentId, fullspace, router, setExpandedCardId],
  );

  const toggleCodex = useCallback(() => {
    if (!canHaveCodex) return;
    if (codexOpen) {
      setExpandedCardId(null);
      router.push(documentPath(documentId));
      return;
    }
    router.push(documentCodexPath(documentId));
  }, [canHaveCodex, codexOpen, documentId, router, setExpandedCardId]);

  const openFullspace = useCallback(() => {
    if (!canHaveCodex) return;
    const href = documentCodexPath(documentId, { full: true });
    if (codexOpen) {
      router.replace(href);
      return;
    }
    router.push(href);
  }, [canHaveCodex, codexOpen, documentId, router]);

  const closeFullspace = useCallback(() => {
    if (!canHaveCodex || !codexOpen) return;
    router.replace(documentCodexPath(documentId));
  }, [canHaveCodex, codexOpen, documentId, router]);

  return {
    codexOpen,
    fullspace,
    setCodexOpen,
    toggleCodex,
    openFullspace,
    closeFullspace,
  };
}
