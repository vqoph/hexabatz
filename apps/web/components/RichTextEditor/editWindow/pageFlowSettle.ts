import { DOCUMENT_PAGE_FLOW_EVENT } from '../extensions';

/** Snapshot of page chrome that must stop changing before outline scroll. */
export function readPageFlowGeometryFingerprint(container: HTMLElement): string {
  const pageCount = container.getAttribute('data-page-count') ?? '';
  const sheetCount = container.querySelectorAll('.document-page-sheet').length;
  const stack = container.querySelector('.document-page-canvas__stack');
  const stackHeight =
    stack instanceof HTMLElement ? Math.round(stack.getBoundingClientRect().height) : 0;
  const spacers = container.querySelectorAll('[data-page-flow]');
  let spacerKey = String(spacers.length);
  for (const node of spacers) {
    if (!(node instanceof HTMLElement)) continue;
    spacerKey += `|${node.style.height || node.getBoundingClientRect().height}`;
  }
  return `${pageCount}:${sheetCount}:${stackHeight}:${spacerKey}`;
}

export type PageFlowSettleOptions = {
  container: HTMLElement;
  /** Invoked on each animation frame during the initial rAF budget. */
  onFrame?: () => void;
  /**
   * When `repeatUntilTimeout` is true, invoked on each page-flow event while
   * waiting for the quiet window (e.g. viewport-anchor restore during reflow).
   */
  onPageFlow?: () => void;
  /**
   * When true, keep listening until a quiet window (`maxMs` after the last
   * page-flow, or after start if none). Always settles once when that window
   * ends so callers complete even if page-flow never fires.
   */
  repeatUntilTimeout?: boolean;
  /**
   * When true with `repeatUntilTimeout`, do not start the quiet timer until at
   * least one page-flow event (edit-window remount remeasure). Without this,
   * settle can fire before the new slice is paginated.
   */
  requireEvent?: boolean;
  /**
   * When true, re-check DOM fingerprint at quiet deadline — if pageCount /
   * spacers / sheet stack still changed, keep waiting (late remount measure).
   */
  stableGeometry?: boolean;
  isStale?: () => boolean;
  rafFrames?: number;
  /** Quiet window after start / last page-flow before finishing (default 500). */
  maxMs?: number;
  /** Absolute cap so a chatty page-flow cannot listen forever (default 30s). */
  maxTotalMs?: number;
  /** When aborted, dispose without settling (Promise rejects with AbortError). */
  signal?: AbortSignal;
};

export type WaitForPageFlowSettleArgs = PageFlowSettleOptions & {
  /** Invoked once when settle completes. */
  onSettled: () => void;
};

/**
 * Callback-based page-flow settle. Prefer {@link pageFlowSettle} for sequential
 * async pipelines (outline navigate, find reveal).
 */
export function waitForPageFlowSettle(args: WaitForPageFlowSettleArgs): () => void {
  const {
    container,
    onSettled,
    onFrame,
    onPageFlow,
    repeatUntilTimeout = false,
    requireEvent = false,
    stableGeometry = false,
    isStale,
    rafFrames = 3,
    maxMs = 500,
    maxTotalMs = 30_000,
    signal,
  } = args;

  let disposed = false;
  let raf = 0;
  let settleTimeoutId: ReturnType<typeof globalThis.setTimeout> | null = null;
  let hardStopTimeoutId: ReturnType<typeof globalThis.setTimeout> | null = null;
  let sawEvent = false;
  let lastFingerprint = stableGeometry ? readPageFlowGeometryFingerprint(container) : '';
  const startedAt = Date.now();

  const cleanup = () => {
    if (raf) cancelAnimationFrame(raf);
    if (settleTimeoutId !== null) clearTimeout(settleTimeoutId);
    if (hardStopTimeoutId !== null) clearTimeout(hardStopTimeoutId);
    container.removeEventListener(DOCUMENT_PAGE_FLOW_EVENT, handlePageFlow);
    signal?.removeEventListener('abort', onAbort);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cleanup();
  };

  const finish = () => {
    if (disposed) return;
    if (signal?.aborted || isStale?.()) {
      dispose();
      return;
    }
    disposed = true;
    cleanup();
    onSettled();
  };

  const onAbort = () => {
    dispose();
  };

  const tryFinishQuiet = () => {
    if (disposed) return;
    if (signal?.aborted || isStale?.()) {
      dispose();
      return;
    }
    if (requireEvent && !sawEvent) {
      // Still waiting for the first remount measure — do not settle early.
      return;
    }
    if (stableGeometry) {
      const next = readPageFlowGeometryFingerprint(container);
      if (next !== lastFingerprint) {
        lastFingerprint = next;
        scheduleQuietDeadline();
        return;
      }
    }
    finish();
  };

  const scheduleQuietDeadline = () => {
    if (settleTimeoutId !== null) clearTimeout(settleTimeoutId);
    const elapsed = Date.now() - startedAt;
    const remainingTotal = Math.max(0, maxTotalMs - elapsed);
    const delay = Math.min(maxMs, remainingTotal);
    settleTimeoutId = globalThis.setTimeout(() => {
      settleTimeoutId = null;
      tryFinishQuiet();
    }, delay);
  };

  const handlePageFlow = () => {
    if (disposed) return;
    if (signal?.aborted || isStale?.()) {
      dispose();
      return;
    }
    if (repeatUntilTimeout) {
      sawEvent = true;
      if (stableGeometry) {
        lastFingerprint = readPageFlowGeometryFingerprint(container);
      }
      onPageFlow?.();
      scheduleQuietDeadline();
      return;
    }
    finish();
  };

  if (signal?.aborted) {
    return dispose;
  }
  signal?.addEventListener('abort', onAbort);

  let frames = rafFrames;
  const tick = () => {
    raf = requestAnimationFrame(() => {
      if (disposed) return;
      onFrame?.();
      frames -= 1;
      if (frames > 0) {
        tick();
      } else if (!repeatUntilTimeout) {
        finish();
      }
    });
  };
  tick();

  container.addEventListener(DOCUMENT_PAGE_FLOW_EVENT, handlePageFlow);

  if (repeatUntilTimeout) {
    // After edit-window remount, page-flow is requested but may take seconds.
    // Only start the quiet clock once we have seen a measure (requireEvent),
    // otherwise wait from t0 for no-op jumps that will not remeasure.
    if (!requireEvent) {
      scheduleQuietDeadline();
    }
    hardStopTimeoutId = globalThis.setTimeout(() => finish(), maxTotalMs);
  } else {
    settleTimeoutId = globalThis.setTimeout(() => finish(), maxMs);
  }

  return dispose;
}

/**
 * Awaitable page-flow settle for sequential navigation pipelines.
 * Rejects with `AbortError` when `signal` aborts before settle.
 */
export function pageFlowSettle(args: PageFlowSettleOptions): Promise<void> {
  const { signal } = args;
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  }

  return new Promise<void>((resolve, reject) => {
    let settled = false;
    const dispose = waitForPageFlowSettle({
      ...args,
      onSettled: () => {
        settled = true;
        resolve();
      },
    });

    const onAbort = () => {
      if (settled) return;
      dispose();
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

/** Double rAF so the browser can paint (e.g. navigate loader) before heavy work. */
export async function waitForNextPaint(): Promise<void> {
  await nextAnimationFrame();
  await nextAnimationFrame();
}
