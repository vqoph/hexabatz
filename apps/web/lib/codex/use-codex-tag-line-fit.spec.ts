/**
 * @vitest-environment happy-dom
 */
import { act, createElement, useEffect, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeasureCodexTagFitConfig } from '@/lib/codex/codex-post-it-tags-fit';
import { useCodexTagLineFit } from '@/lib/codex/use-codex-tag-line-fit';

const measureCodexTagVisibleCount = vi.fn();

vi.mock('@/lib/codex/codex-post-it-tags-fit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/codex/codex-post-it-tags-fit')>();
  return {
    ...actual,
    measureCodexTagVisibleCount: (...args: unknown[]) => measureCodexTagVisibleCount(...args),
  };
});

type HookApi = ReturnType<typeof useCodexTagLineFit>;

const FIT_CONFIG: MeasureCodexTagFitConfig = {
  tagSelector: '[data-tag]',
  overflowSelector: '[data-overflow]',
  maxLines: 2,
};

type ResizeObserverCallback = (entries: ResizeObserverEntry[], observer: ResizeObserver) => void;

let resizeCallback: ResizeObserverCallback | undefined;
let observedElements: Element[];

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeCallback = callback;
  }
  observe(target: Element) {
    observedElements.push(target);
  }
  disconnect() {
    resizeCallback = undefined;
    observedElements = [];
  }
  unobserve() {}
}

function Harness({
  tags,
  config,
  attachRefs,
  visibleWidth,
  onReady,
}: {
  tags: readonly string[];
  config: MeasureCodexTagFitConfig;
  attachRefs: boolean;
  visibleWidth: number;
  onReady: (api: HookApi) => void;
}): ReactElement {
  const api = useCodexTagLineFit(tags, config);
  useEffect(() => {
    onReady(api);
  });
  if (!attachRefs) return createElement('div');
  return createElement(
    'div',
    null,
    createElement('div', {
      ref: api.visibleRef,
      'data-visible': '',
      style: { width: `${visibleWidth}px` },
    }),
    createElement('div', {
      ref: api.measureRef,
      'data-measure': '',
    }),
  );
}

describe('useCodexTagLineFit', () => {
  let root: Root | undefined;
  let host: HTMLDivElement | undefined;
  let latest: HookApi | undefined;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  });

  beforeEach(() => {
    measureCodexTagVisibleCount.mockReset();
    measureCodexTagVisibleCount.mockReturnValue(2);
    resizeCallback = undefined;
    observedElements = [];
    latest = undefined;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = undefined;
    host?.remove();
    host = undefined;
    document.body.replaceChildren();
  });

  function renderHarness(props: {
    tags: readonly string[];
    config?: MeasureCodexTagFitConfig;
    attachRefs?: boolean;
    visibleWidth?: number;
  }) {
    const { tags, config = FIT_CONFIG, attachRefs = true, visibleWidth = 200 } = props;
    // happy-dom does not derive clientWidth from style.width. Stub before mount so
    // the initial useLayoutEffect already sees the intended width.
    const previousClientWidth = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth',
    );
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.hasAttribute('data-visible')) {
          return visibleWidth;
        }
        return previousClientWidth?.get?.call(this) ?? 0;
      },
    });
    try {
      act(() => {
        root?.render(
          createElement(Harness, {
            tags,
            config,
            attachRefs,
            visibleWidth,
            onReady: (api) => {
              latest = api;
            },
          }),
        );
      });
    } finally {
      if (previousClientWidth !== undefined) {
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', previousClientWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
      }
    }
  }

  function api(): HookApi {
    if (latest === undefined) throw new Error('hook has not rendered');
    return latest;
  }

  it('sets visibleCount to 0 when there are no tags', () => {
    renderHarness({ tags: [] });
    expect(api().visibleCount).toBe(0);
    expect(measureCodexTagVisibleCount).not.toHaveBeenCalled();
  });

  it('sets visibleCount to 0 when refs are not attached', () => {
    renderHarness({ tags: ['alpha', 'beta'], attachRefs: false });
    expect(api().visibleCount).toBe(0);
    expect(measureCodexTagVisibleCount).not.toHaveBeenCalled();
  });

  it('syncs measure width and applies the measured visible count', () => {
    measureCodexTagVisibleCount.mockReturnValue(1);
    renderHarness({ tags: ['alpha', 'beta', 'gamma'], visibleWidth: 160 });

    const measure = host?.querySelector<HTMLElement>('[data-measure]');
    expect(measure?.style.width).toBe('160px');
    expect(measureCodexTagVisibleCount).toHaveBeenCalled();
    const [rootArg, configArg] = measureCodexTagVisibleCount.mock.calls.at(-1)!;
    expect(rootArg).toBe(measure);
    expect(configArg).toEqual(FIT_CONFIG);
    expect(api().visibleCount).toBe(1);
  });

  it('observes the visible element and remeasures on resize', () => {
    measureCodexTagVisibleCount.mockReturnValue(3);
    renderHarness({ tags: ['a', 'b', 'c'], visibleWidth: 240 });

    expect(observedElements).toHaveLength(1);
    expect(observedElements[0]).toBe(host?.querySelector('[data-visible]'));
    expect(api().visibleCount).toBe(3);

    measureCodexTagVisibleCount.mockReturnValue(2);
    const visible = host?.querySelector<HTMLElement>('[data-visible]');
    if (visible !== undefined && visible !== null) {
      Object.defineProperty(visible, 'clientWidth', {
        configurable: true,
        get: () => 100,
      });
    }

    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(host?.querySelector<HTMLElement>('[data-measure]')?.style.width).toBe('100px');
    expect(api().visibleCount).toBe(2);
  });

  it('remeasures when the tag list changes', () => {
    measureCodexTagVisibleCount.mockReturnValue(2);
    renderHarness({ tags: ['alpha', 'beta'] });
    expect(api().visibleCount).toBe(2);

    measureCodexTagVisibleCount.mockReturnValue(1);
    renderHarness({ tags: ['alpha', 'beta', 'gamma'] });
    expect(api().visibleCount).toBe(1);
  });

  it('keeps the same visibleCount when the measure result is unchanged', () => {
    measureCodexTagVisibleCount.mockReturnValue(2);
    renderHarness({ tags: ['a', 'b', 'c'] });
    const first = api();
    expect(first.visibleCount).toBe(2);

    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(api().visibleCount).toBe(2);
    expect(api()).toBe(first);
  });
});
