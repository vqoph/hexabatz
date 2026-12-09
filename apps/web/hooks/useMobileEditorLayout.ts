import { useLayoutEffect, useState, type RefObject } from 'react';
import { MOBILE_VIEWPORT_MAX_WIDTH_PX } from '@/lib/platform/mobileViewport';
import { useMobileViewport } from '@/hooks/useMobileViewport';

/**
 * Mobile editor chrome + scroll layout: phone viewport or editor pane narrower than
 * {@link MOBILE_VIEWPORT_MAX_WIDTH_PX} (e.g. Codex split). Nav drawer still uses viewport only.
 */
export function useMobileEditorLayout(containerRef: RefObject<HTMLElement | null>): {
  isMobileViewport: boolean;
  isMobileEditorLayout: boolean;
} {
  const isMobileViewport = useMobileViewport();
  const [isNarrowPane, setIsNarrowPane] = useState(false);

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const sync = () => {
      const width = element.getBoundingClientRect().width;
      setIsNarrowPane(width > 0 && width <= MOBILE_VIEWPORT_MAX_WIDTH_PX);
    };

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => observer.disconnect();
  }, [containerRef]);

  return {
    isMobileViewport,
    isMobileEditorLayout: isMobileViewport || isNarrowPane,
  };
}
