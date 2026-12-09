import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOCUMENT_PAGE_FLOW_EVENT } from '../extensions/pageFlow/pageFlowContext';
import { pageFlowSettle, waitForPageFlowSettle } from './pageFlowSettle';

function createMockContainer(): HTMLElement {
  const listeners = new Map<string, Set<EventListener>>();
  return {
    addEventListener(type: string, listener: EventListener) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type: string, listener: EventListener) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event: Event) {
      listeners.get(event.type)?.forEach((listener) => listener(event));
      return true;
    },
  } as HTMLElement;
}

describe('waitForPageFlowSettle', () => {
  let container: HTMLElement;
  let rafCallbacks: FrameRequestCallback[];

  beforeEach(() => {
    vi.useFakeTimers();
    container = createMockContainer();
    rafCallbacks = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const flushRafFrames = (count: number) => {
    for (let i = 0; i < count; i += 1) {
      const cb = rafCallbacks.shift();
      cb?.(0);
    }
  };

  it('calls onSettled after rAF frames complete', () => {
    const onSettled = vi.fn();
    waitForPageFlowSettle({ container, onSettled, rafFrames: 2 });

    expect(onSettled).not.toHaveBeenCalled();
    flushRafFrames(2);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('calls onSettled when page flow event fires (one-shot)', () => {
    const onSettled = vi.fn();
    waitForPageFlowSettle({ container, onSettled, rafFrames: 10 });

    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('respects isStale and skips onSettled', () => {
    const onSettled = vi.fn();
    waitForPageFlowSettle({
      container,
      onSettled,
      isStale: () => true,
    });

    flushRafFrames(3);
    vi.runAllTimers();
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('cleanup cancels pending settle without calling onSettled', () => {
    const onSettled = vi.fn();
    const cleanup = waitForPageFlowSettle({
      container,
      onSettled,
      rafFrames: 10,
    });

    cleanup();
    flushRafFrames(10);
    vi.runAllTimers();
    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('repeatUntilTimeout calls onPageFlow per event and onSettled once after quiet', () => {
    const onSettled = vi.fn();
    const onPageFlow = vi.fn();
    waitForPageFlowSettle({
      container,
      onSettled,
      onPageFlow,
      repeatUntilTimeout: true,
      rafFrames: 3,
      maxMs: 500,
    });

    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    expect(onPageFlow).toHaveBeenCalledTimes(2);
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);
    expect(onSettled).toHaveBeenCalledTimes(1);

    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    expect(onPageFlow).toHaveBeenCalledTimes(2);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('repeatUntilTimeout still settles when page-flow never fires (no-op navigate)', () => {
    const onSettled = vi.fn();
    waitForPageFlowSettle({
      container,
      onSettled,
      repeatUntilTimeout: true,
      rafFrames: 3,
      maxMs: 500,
    });

    flushRafFrames(3);
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('repeatUntilTimeout extends quiet window while page-flow is still arriving', () => {
    const onSettled = vi.fn();
    const onPageFlow = vi.fn();
    waitForPageFlowSettle({
      container,
      onSettled,
      onPageFlow,
      repeatUntilTimeout: true,
      rafFrames: 3,
      maxMs: 500,
      maxTotalMs: 5_000,
    });

    vi.advanceTimersByTime(400);
    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    expect(onPageFlow).toHaveBeenCalledTimes(1);
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(200);
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('one-shot path finishes on timeout when neither rAF nor page-flow settles', () => {
    const onSettled = vi.fn();
    waitForPageFlowSettle({
      container,
      onSettled,
      rafFrames: 10,
      maxMs: 500,
    });

    expect(onSettled).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('pageFlowSettle resolves after quiet window', async () => {
    const promise = pageFlowSettle({
      container,
      repeatUntilTimeout: true,
      maxMs: 500,
    });

    let resolved = false;
    void promise.then(() => {
      resolved = true;
    });

    vi.advanceTimersByTime(499);
    await Promise.resolve();
    expect(resolved).toBe(false);

    vi.advanceTimersByTime(1);
    await expect(promise).resolves.toBeUndefined();
    expect(resolved).toBe(true);
  });

  it('pageFlowSettle rejects when aborted', async () => {
    const abort = new AbortController();
    const promise = pageFlowSettle({
      container,
      repeatUntilTimeout: true,
      maxMs: 5_000,
      signal: abort.signal,
    });

    abort.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('requireEvent does not settle before the first page-flow (edit-window remount)', () => {
    const onSettled = vi.fn();
    waitForPageFlowSettle({
      container,
      onSettled,
      repeatUntilTimeout: true,
      requireEvent: true,
      maxMs: 500,
      maxTotalMs: 5_000,
    });

    vi.advanceTimersByTime(500);
    expect(onSettled).not.toHaveBeenCalled();

    container.dispatchEvent(new Event(DOCUMENT_PAGE_FLOW_EVENT, { bubbles: true }));
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });
});
