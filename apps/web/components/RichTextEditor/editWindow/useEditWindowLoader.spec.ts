/**
 * @vitest-environment happy-dom
 */
import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MINIMUM_LOADER_DISPLAY_MS } from './editWindowChrome';
import { useEditWindowLoader, type UseEditWindowLoaderResult } from './useEditWindowLoader';

describe('useEditWindowLoader', () => {
  let root: Root | undefined;
  let host: HTMLDivElement;
  let latest: UseEditWindowLoaderResult | null = null;

  function Harness() {
    const value = useEditWindowLoader({ scrollContainerRef: { current: null } });
    useEffect(() => {
      latest = value;
    });
    return null;
  }

  const loader = () => {
    if (latest === null) throw new Error('hook has not rendered');
    return latest;
  };

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    vi.useFakeTimers();
    latest = null;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(createElement(Harness)));
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = undefined;
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it('keeps the navigate loader visible for the minimum display time', async () => {
    act(() => loader().showNavigateLoader());
    expect(loader().loader).toBe('navigate');

    act(() => loader().completeNavigateLoader());
    expect(loader().loader).toBe('navigate');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINIMUM_LOADER_DISPLAY_MS + 1);
    });
    expect(loader().loader).toBeNull();
  });

  it('dismisses immediately once the minimum display time has already elapsed', async () => {
    act(() => loader().showNavigateLoader());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINIMUM_LOADER_DISPLAY_MS + 50);
    });

    act(() => loader().completeNavigateLoader());
    expect(loader().loader).toBeNull();
  });

  it('bumps the epoch on every navigate so the overlay remounts', () => {
    const before = loader().loaderEpoch;
    act(() => loader().showNavigateLoader());
    act(() => loader().showNavigateLoader());

    expect(loader().loaderEpoch).toBe(before + 2);
  });

  it('cancels a stale finish timer when navigation restarts', async () => {
    act(() => loader().showNavigateLoader());
    act(() => loader().completeNavigateLoader());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINIMUM_LOADER_DISPLAY_MS - 100);
    });
    act(() => loader().showNavigateLoader());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(loader().loader).toBe('navigate');

    act(() => loader().completeNavigateLoader());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINIMUM_LOADER_DISPLAY_MS + 1);
    });
    expect(loader().loader).toBeNull();
  });

  it('shows edge loaders and applies the same minimum display time', async () => {
    act(() => loader().showEdgeLoader('previous'));
    expect(loader().loader).toBe('previous');

    act(() => loader().finishLoader(null));
    expect(loader().loader).toBe('previous');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINIMUM_LOADER_DISPLAY_MS + 1);
    });
    expect(loader().loader).toBeNull();
  });
});
