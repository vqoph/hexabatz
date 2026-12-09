/**
 * Quiet period after the last scroll event before treating the viewport as settled.
 * Shared by find chrome refresh and edit-window edge-scroll.
 */
export const SCROLL_SETTLE_MS = 120;

/**
 * Subscribe to scroll and invoke `onSettled` once scrolling has been quiet for
 * `settleMs`. Pure DOM helper — unit-testable without React.
 */
export function subscribeScrollSettled(
  scrollRoot: HTMLElement,
  onSettled: () => void,
  settleMs: number = SCROLL_SETTLE_MS,
): () => void {
  let timer: ReturnType<typeof globalThis.setTimeout> | null = null;

  const onScroll = () => {
    if (timer) clearTimeout(timer);
    timer = globalThis.setTimeout(() => {
      timer = null;
      onSettled();
    }, settleMs);
  };

  scrollRoot.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    scrollRoot.removeEventListener('scroll', onScroll);
    if (timer) clearTimeout(timer);
  };
}
