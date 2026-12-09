import clsx from 'clsx';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

type HorizontalSplitPaneProps = {
  first: ReactNode;
  second: ReactNode;
  /** Fraction of width for the first pane (0–1). */
  defaultRatio: number;
  minFirstPx?: number;
  minSecondPx?: number;
  storageKey?: string;
  className?: string;
  dividerTestId?: string;
  /**
   * Fired on drag release when the second pane has been dragged past its
   * steady max (first pane below minFirstPx). During the drag the panes may
   * overshoot past the mins so the second pane can cover the full area.
   * Not persisted as a stored ratio.
   */
  onSecondPaneAtMax?: () => void;
  /**
   * Fired on drag release when the second pane has been dragged past its
   * steady min. Same overshoot rules as onSecondPaneAtMax.
   * Not persisted as a stored ratio.
   */
  onSecondPaneAtMin?: () => void;
};

type DragEdge = 'max' | 'min' | null;

function readStoredRatio(storageKey: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const raw = localStorage.getItem(storageKey);
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (Number.isNaN(parsed) || parsed <= 0.12 || parsed >= 0.88) return fallback;
  return parsed;
}

function clampRatio(ratio: number, width: number, minFirstPx: number, minSecondPx: number): number {
  if (width <= 0) return ratio;
  const minRatio = minFirstPx / width;
  const maxRatio = 1 - minSecondPx / width;
  if (maxRatio < minRatio) return 0.5;
  return Math.min(maxRatio, Math.max(minRatio, ratio));
}

/** Visual drag range: full coverage allowed; hard floor/ceiling only at 0/1. */
function dragRatio(unclamped: number): number {
  return Math.min(1, Math.max(0, unclamped));
}

function edgeForUnclamped(
  unclamped: number,
  width: number,
  minFirstPx: number,
  minSecondPx: number,
): DragEdge {
  if (width <= 0) return null;
  const minRatio = minFirstPx / width;
  const maxRatio = 1 - minSecondPx / width;
  if (maxRatio < minRatio) return null;
  // Second pane past steady max ↔ first pane below its minimum.
  if (unclamped <= minRatio) return 'max';
  // Second pane past steady min ↔ first pane above its maximum.
  if (unclamped >= maxRatio) return 'min';
  return null;
}

export function HorizontalSplitPane({
  first,
  second,
  defaultRatio,
  minFirstPx = 280,
  minSecondPx = 280,
  storageKey,
  className,
  dividerTestId = 'horizontal-split-divider',
  onSecondPaneAtMax,
  onSecondPaneAtMin,
}: HorizontalSplitPaneProps) {
  const [ratio, setRatio] = useState(() =>
    storageKey ? readStoredRatio(storageKey, defaultRatio) : defaultRatio,
  );
  const ratioRef = useRef(ratio);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startRatio: number } | null>(null);
  const dragEdgeRef = useRef<DragEdge>(null);
  const onSecondPaneAtMaxRef = useRef(onSecondPaneAtMax);
  const onSecondPaneAtMinRef = useRef(onSecondPaneAtMin);

  useEffect(() => {
    ratioRef.current = ratio;
  }, [ratio]);

  useEffect(() => {
    onSecondPaneAtMaxRef.current = onSecondPaneAtMax;
  }, [onSecondPaneAtMax]);

  useEffect(() => {
    onSecondPaneAtMinRef.current = onSecondPaneAtMin;
  }, [onSecondPaneAtMin]);

  const persistRatio = useCallback(
    (next: number) => {
      if (storageKey) localStorage.setItem(storageKey, String(next));
    },
    [storageKey],
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
    dragEdgeRef.current = null;
    document.body.style.removeProperty('cursor');
    document.body.style.removeProperty('user-select');
  }, []);

  const settleRatio = useCallback(() => {
    const width = containerRef.current?.getBoundingClientRect().width ?? 0;
    const next = clampRatio(ratioRef.current, width, minFirstPx, minSecondPx);
    ratioRef.current = next;
    setRatio(next);
    persistRatio(next);
  }, [minFirstPx, minSecondPx, persistRatio]);

  const finishDrag = useCallback(
    (pointerId: number) => {
      if (!dragRef.current || dragRef.current.pointerId !== pointerId) return;
      const edge = dragEdgeRef.current;
      if (edge === 'max' && onSecondPaneAtMaxRef.current) {
        endDrag();
        onSecondPaneAtMaxRef.current();
        return;
      }
      if (edge === 'min' && onSecondPaneAtMinRef.current) {
        endDrag();
        onSecondPaneAtMinRef.current();
        return;
      }
      settleRatio();
      endDrag();
    },
    [endDrag, settleRatio],
  );

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const container = containerRef.current;
      if (!drag || !container) return;
      const width = container.getBoundingClientRect().width;
      if (width <= 0) return;
      const delta = event.clientX - drag.startX;
      const unclamped = drag.startRatio + delta / width;
      dragEdgeRef.current = edgeForUnclamped(unclamped, width, minFirstPx, minSecondPx);
      const next = dragRatio(unclamped);
      ratioRef.current = next;
      setRatio(next);
    };
    const onPointerUp = (event: PointerEvent) => {
      finishDrag(event.pointerId);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [finishDrag, minFirstPx, minSecondPx]);

  const onDividerPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragEdgeRef.current = null;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startRatio: ratio,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const onDividerPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    finishDrag(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const secondRatio = 1 - ratio;

  return (
    <div
      ref={containerRef}
      className={clsx('flex h-full min-h-0 w-full min-w-0', className)}
      data-testid="horizontal-split-pane"
    >
      <div
        className="min-h-0 min-w-0 overflow-hidden flex flex-col"
        style={{ flex: `${ratio} 1 0%` }}
      >
        {first}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(ratio * 100)}
        tabIndex={0}
        data-testid={dividerTestId}
        className={clsx(
          'shrink-0 w-2.5 cursor-col-resize touch-none',
          'bg-border-strong hover:bg-accent/40 active:bg-accent/60',
          'transition-colors',
        )}
        onPointerDown={onDividerPointerDown}
        onPointerUp={onDividerPointerUp}
      />
      <div
        className="min-h-0 min-w-0 overflow-hidden flex flex-col"
        style={{ flex: `${secondRatio} 1 0%` }}
      >
        {second}
      </div>
    </div>
  );
}
