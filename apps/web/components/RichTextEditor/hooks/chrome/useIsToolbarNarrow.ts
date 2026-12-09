import { useLayoutEffect, useState, type RefObject } from 'react';
import { shouldCollapseFormatToolbarGroups } from '../../helpers/editorChromeBreakpoints';

/**
 * Whether format toolbar groups should collapse behind chevrons, based on
 * `.document-editor-chrome` header width (ResizeObserver).
 * Defaults to false until measured to avoid collapsing on first paint.
 */
export function useIsToolbarNarrow(toolbarRef: RefObject<HTMLElement | null>): {
  collapseFormatGroups: boolean;
} {
  const [collapseFormatGroups, setCollapseFormatGroups] = useState(false);

  useLayoutEffect(() => {
    const element = toolbarRef.current;
    if (!element) return;

    const sync = () => {
      const width = element.getBoundingClientRect().width;
      setCollapseFormatGroups(shouldCollapseFormatToolbarGroups(width));
    };

    sync();

    const observer = new ResizeObserver(() => {
      sync();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [toolbarRef]);

  return { collapseFormatGroups };
}
