import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MINIMUM_LOADER_DISPLAY_MS } from './editWindowChrome';
import type { EditWindowLoader } from './types';

export type UseEditWindowLoaderResult = {
  loader: EditWindowLoader;
  loaderEpoch: number;
  showNavigateLoader: () => void;
  /** Dismiss navigate loader (call from pipeline `finally` after scroll). */
  completeNavigateLoader: () => void;
  finishLoader: (next: EditWindowLoader) => void;
  showEdgeLoader: (edge: 'previous' | 'next') => void;
  cancelNavigateFinalize: () => void;
};

export function useEditWindowLoader(_args: {
  scrollContainerRef: React.RefObject<HTMLElement | null>;
}): UseEditWindowLoaderResult {
  const [loader, setLoader] = useState<EditWindowLoader>(null);
  const [loaderEpoch, setLoaderEpoch] = useState(0);
  const loaderShownAtRef = useRef<number | null>(null);
  const loaderFinishTimeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);
  const navigateGenerationRef = useRef(0);

  const markLoaderShown = useCallback(() => {
    if (loaderFinishTimeoutRef.current) {
      clearTimeout(loaderFinishTimeoutRef.current);
      loaderFinishTimeoutRef.current = null;
    }
    loaderShownAtRef.current = Date.now();
  }, []);

  const finishLoader = useCallback((next: EditWindowLoader) => {
    if (loaderFinishTimeoutRef.current) {
      clearTimeout(loaderFinishTimeoutRef.current);
    }
    loaderFinishTimeoutRef.current = null;
    const shownAt = loaderShownAtRef.current;
    const apply = () => {
      loaderShownAtRef.current = null;
      setLoader(next);
    };
    if (shownAt === null) {
      apply();
      return;
    }
    const remaining = MINIMUM_LOADER_DISPLAY_MS - (Date.now() - shownAt);
    if (remaining <= 0) {
      apply();
      return;
    }
    loaderFinishTimeoutRef.current = globalThis.setTimeout(apply, remaining);
  }, []);

  const cancelNavigateFinalize = useCallback(() => {
    // Kept for API stability; settle cancellation is owned by AbortController in
    // the outline/find navigation pipelines.
  }, []);

  const showNavigateLoader = useCallback(() => {
    cancelNavigateFinalize();
    navigateGenerationRef.current += 1;
    markLoaderShown();
    flushSync(() => {
      setLoaderEpoch((value) => value + 1);
      setLoader('navigate');
    });
  }, [cancelNavigateFinalize, markLoaderShown]);

  const showEdgeLoader = useCallback(
    (edge: 'previous' | 'next') => {
      markLoaderShown();
      setLoader(edge);
    },
    [markLoaderShown],
  );

  const completeNavigateLoader = useCallback(() => {
    // Pipeline already awaited page-flow settle + scroll; just dismiss.
    finishLoader(null);
  }, [finishLoader]);

  return {
    loader,
    loaderEpoch,
    showNavigateLoader,
    completeNavigateLoader,
    finishLoader,
    showEdgeLoader,
    cancelNavigateFinalize,
  };
}
