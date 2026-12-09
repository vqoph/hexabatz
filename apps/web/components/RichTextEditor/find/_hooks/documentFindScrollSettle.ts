import { useEffect, useRef, type RefObject } from 'react';
import { SCROLL_SETTLE_MS, subscribeScrollSettled } from '@/lib/dom/scroll-settle';

export { SCROLL_SETTLE_MS as FIND_SCROLL_SETTLE_MS, subscribeScrollSettled };

/**
 * When `enabled`, runs `onSettled` after scroll on `scrollRootRef` has been
 * quiet for `settleMs`. Used to refresh find highlights once the viewport stops
 * moving (TipTap decoration remap).
 */
export function useScrollSettled(
  scrollRootRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onSettled: () => void,
  settleMs: number = SCROLL_SETTLE_MS,
): void {
  const onSettledRef = useRef(onSettled);

  useEffect(() => {
    onSettledRef.current = onSettled;
  }, [onSettled]);

  useEffect(() => {
    if (!enabled) return;
    const root = scrollRootRef.current;
    if (!root) return;
    return subscribeScrollSettled(
      root,
      () => {
        onSettledRef.current();
      },
      settleMs,
    );
  }, [enabled, scrollRootRef, settleMs]);
}
