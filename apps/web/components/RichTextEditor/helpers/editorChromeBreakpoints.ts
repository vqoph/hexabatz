/**
 * **Toolbar** (`.document-editor-chrome` header) width breakpoints — measured with ResizeObserver.
 * Not the browser viewport. Phone layout uses `MOBILE_VIEWPORT_*` in `@/lib/mobileViewport`.
 */

/** Below this toolbar width: collapse format groups behind chevrons. */
export const TOOLBAR_FORMAT_GROUPS_COLLAPSE_MAX_WIDTH = 1043;

/** Format groups expand fully when toolbar width is at least this (px). */
export const TOOLBAR_FORMAT_GROUPS_INLINE_MIN_WIDTH = 1044;

export function shouldCollapseFormatToolbarGroups(toolbarWidthPx: number): boolean {
  return toolbarWidthPx <= TOOLBAR_FORMAT_GROUPS_COLLAPSE_MAX_WIDTH;
}
