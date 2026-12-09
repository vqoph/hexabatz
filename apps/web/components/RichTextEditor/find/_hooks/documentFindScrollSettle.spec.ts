import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIND_SCROLL_SETTLE_MS, subscribeScrollSettled } from './documentFindScrollSettle';

function makeScrollRoot(): HTMLElement {
  const listeners = new Map<string, SetEventListener[]>();
  type SetEventListener = (event: Event) => void;
  return {
    addEventListener(type: string, listener: SetEventListener) {
      const set = listeners.get(type) ?? [];
      set.push(listener);
      listeners.set(type, set);
    },
    removeEventListener(type: string, listener: SetEventListener) {
      const set = listeners.get(type);
      if (!set) return;
      listeners.set(
        type,
        set.filter((entry) => entry !== listener),
      );
    },
    dispatchEvent(event: Event) {
      for (const listener of listeners.get(event.type) ?? []) {
        listener(event);
      }
      return true;
    },
  } as unknown as HTMLElement;
}

describe('subscribeScrollSettled', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it(`invokes onSettled once after ${FIND_SCROLL_SETTLE_MS}ms of scroll quiet`, () => {
    const root = makeScrollRoot();
    const onSettled = vi.fn();
    const unsubscribe = subscribeScrollSettled(root, onSettled);

    root.dispatchEvent(new Event('scroll'));
    root.dispatchEvent(new Event('scroll'));
    root.dispatchEvent(new Event('scroll'));
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(FIND_SCROLL_SETTLE_MS - 1);
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onSettled).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('resets the quiet timer on each scroll', () => {
    const root = makeScrollRoot();
    const onSettled = vi.fn();
    const unsubscribe = subscribeScrollSettled(root, onSettled, 100);

    root.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(80);
    root.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(80);
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(20);
    expect(onSettled).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('does not fire after unsubscribe', () => {
    const root = makeScrollRoot();
    const onSettled = vi.fn();
    const unsubscribe = subscribeScrollSettled(root, onSettled, 50);

    root.dispatchEvent(new Event('scroll'));
    unsubscribe();
    vi.advanceTimersByTime(50);
    expect(onSettled).not.toHaveBeenCalled();
  });
});
