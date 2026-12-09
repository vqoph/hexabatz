import { useEffect, useRef, type RefObject } from 'react';

/**
 * Returns a ref that always holds the latest `value` (updated after each commit).
 * Use it to read fresh props/callbacks from long-lived closures (timers, TipTap
 * handlers, DOM listeners) without re-subscribing them.
 *
 * The returned ref is mutable on purpose: callers may also write to it to
 * advance the value ahead of the next commit.
 */
export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
