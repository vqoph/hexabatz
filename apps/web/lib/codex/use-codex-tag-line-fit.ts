import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  measureCodexTagVisibleCount,
  type MeasureCodexTagFitConfig,
} from './codex-post-it-tags-fit';

export function useCodexTagLineFit(
  tagLabels: readonly string[],
  config: MeasureCodexTagFitConfig,
): {
  visibleRef: RefObject<HTMLDivElement | null>;
  measureRef: RefObject<HTMLDivElement | null>;
  visibleCount: number;
} {
  const visibleRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(tagLabels.length);
  const tagKey = tagLabels.join('\0');
  const tagCount = tagLabels.length;
  const { maxLines, tagSelector, overflowSelector, leadingSelector } = config;

  useLayoutEffect(() => {
    const visible = visibleRef.current;
    const measure = measureRef.current;
    if (!visible || !measure || tagCount === 0) {
      setVisibleCount(0);
      return;
    }

    const remeasure = () => {
      measure.style.width = `${visible.clientWidth}px`;
      const next = measureCodexTagVisibleCount(measure, {
        maxLines,
        tagSelector,
        overflowSelector,
        leadingSelector,
      });
      setVisibleCount((current) => (current === next ? current : next));
    };

    remeasure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(visible);
    return () => observer.disconnect();
  }, [tagKey, tagCount, maxLines, tagSelector, overflowSelector, leadingSelector]);

  return { visibleRef, measureRef, visibleCount };
}
