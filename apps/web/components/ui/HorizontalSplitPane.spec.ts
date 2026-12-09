/**
 * @vitest-environment happy-dom
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HorizontalSplitPane } from './HorizontalSplitPane';

const CONTAINER_WIDTH = 1000;

function dispatchPointer(
  target: EventTarget,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  init: PointerEventInit,
) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }));
}

describe('HorizontalSplitPane edge commits', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onSecondPaneAtMax: ReturnType<typeof vi.fn<() => void>>;
  let onSecondPaneAtMin: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onSecondPaneAtMax = vi.fn<() => void>();
    onSecondPaneAtMin = vi.fn<() => void>();

    act(() => {
      root.render(
        createElement(HorizontalSplitPane, {
          defaultRatio: 0.5,
          minFirstPx: 320,
          minSecondPx: 300,
          onSecondPaneAtMax,
          onSecondPaneAtMin,
          first: createElement('div', null, 'first'),
          second: createElement('div', null, 'second'),
        }),
      );
    });

    const pane = container.querySelector('[data-testid="horizontal-split-pane"]') as HTMLDivElement;
    pane.getBoundingClientRect = () =>
      ({
        width: CONTAINER_WIDTH,
        height: 400,
        top: 0,
        left: 0,
        right: CONTAINER_WIDTH,
        bottom: 400,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function divider() {
    return container.querySelector('[data-testid="horizontal-split-divider"]') as HTMLDivElement;
  }

  it('does not commit fullspace while dragging past second-pane max', () => {
    const handle = divider();
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 1, clientX: 500 });
      // Past first-pane min (320px → ratio 0.32): unclamped well below.
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 100 });
    });
    expect(onSecondPaneAtMax).not.toHaveBeenCalled();
    expect(onSecondPaneAtMin).not.toHaveBeenCalled();
  });

  it('allows the second pane to overshoot and cover the full area while dragging', () => {
    const handle = divider();
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 1, clientX: 500 });
      // startRatio 0.5 + (0-500)/1000 = 0 → full second-pane cover.
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 0 });
    });
    expect(handle.getAttribute('aria-valuenow')).toBe('0');
    expect(onSecondPaneAtMax).not.toHaveBeenCalled();
  });

  it('commits fullspace on release while still past second-pane max', () => {
    const handle = divider();
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 1, clientX: 500 });
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 0 });
      dispatchPointer(window, 'pointerup', { pointerId: 1, clientX: 0 });
    });
    expect(onSecondPaneAtMax).toHaveBeenCalledTimes(1);
    expect(onSecondPaneAtMin).not.toHaveBeenCalled();
  });

  it('does not commit fullspace if the drag leaves the max edge before release', () => {
    const handle = divider();
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 1, clientX: 500 });
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 100 });
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 500 });
      dispatchPointer(window, 'pointerup', { pointerId: 1, clientX: 500 });
    });
    expect(onSecondPaneAtMax).not.toHaveBeenCalled();
    expect(onSecondPaneAtMin).not.toHaveBeenCalled();
    expect(handle.getAttribute('aria-valuenow')).toBe('50');
  });

  it('reclamps to the steady min when releasing between the edge and full cover without commit', () => {
    // No at-max handler: overshoot then release should settle at minFirst.
    act(() => {
      root.render(
        createElement(HorizontalSplitPane, {
          defaultRatio: 0.5,
          minFirstPx: 320,
          minSecondPx: 300,
          onSecondPaneAtMin,
          first: createElement('div', null, 'first'),
          second: createElement('div', null, 'second'),
        }),
      );
    });
    const pane = container.querySelector('[data-testid="horizontal-split-pane"]') as HTMLDivElement;
    pane.getBoundingClientRect = () =>
      ({
        width: CONTAINER_WIDTH,
        height: 400,
        top: 0,
        left: 0,
        right: CONTAINER_WIDTH,
        bottom: 400,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    const handle = divider();
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 1, clientX: 500 });
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 0 });
      dispatchPointer(window, 'pointerup', { pointerId: 1, clientX: 0 });
    });
    expect(onSecondPaneAtMax).not.toHaveBeenCalled();
    // minFirst 320 / 1000 → 32%
    expect(handle.getAttribute('aria-valuenow')).toBe('32');
  });

  it('commits close on release while still past second-pane min', () => {
    const handle = divider();
    act(() => {
      dispatchPointer(handle, 'pointerdown', { pointerId: 1, clientX: 500 });
      // Past second-pane min (300px → first max ratio 0.7), overshoot to full first.
      dispatchPointer(window, 'pointermove', { pointerId: 1, clientX: 1000 });
      dispatchPointer(window, 'pointerup', { pointerId: 1, clientX: 1000 });
    });
    expect(onSecondPaneAtMin).toHaveBeenCalledTimes(1);
    expect(onSecondPaneAtMax).not.toHaveBeenCalled();
  });
});
