import { useCallback, useRef, useState } from 'react';
import type { DocumentFindState } from '../documentFindCore';
import { initialDocumentFindState } from '../documentFindCore';

/**
 * Manages state and refs for the document find feature.
 *
 * Maintains:
 * - The current find/replace state (query, matches, activeIndex, etc.)
 * - Refs that need to be kept in sync outside the render cycle
 * - Generation counter for scan debouncing
 * - Dual debounce timers (mounted + full progressive)
 * - Serialized scan gate so WASM scans never run in parallel
 *
 * Use {@link commit} whenever React state and `stateRef` must stay aligned.
 * Call sites that intentionally update only `stateRef` (e.g. keystroke query)
 * may write the ref directly.
 */
export function useDocumentFindState() {
  const [state, setState] = useState<DocumentFindState>(initialDocumentFindState);

  const stateRef = useRef(state);
  const markdownRef = useRef('');

  // Generation counter for debounced rescans (incremented on query/open changes).
  const refreshGenerationRef = useRef(0);

  // Dual debounce timers from the same keystroke (mounted @250ms, full @700ms).
  const mountedDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Serialized scan chain — prevents parallel UniFFI/WASM find scans.
  const scanGateRef = useRef(Promise.resolve());

  /** True when the next successful scan should reveal (scroll/select) the active match. */
  const revealOnNextScanRef = useRef(false);

  const commit = useCallback((next: DocumentFindState) => {
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  return {
    state,
    commit,
    stateRef,
    markdownRef,
    refreshGenerationRef,
    mountedDebounceTimerRef,
    fullDebounceTimerRef,
    scanGateRef,
    revealOnNextScanRef,
  };
}
