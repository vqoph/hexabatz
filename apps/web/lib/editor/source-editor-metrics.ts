/** Shared metrics for the source-mode editor (CodeMirror 6 theme + layout). */

/** Body font size used by SourceEditor / source pane. */
export const SOURCE_EDITOR_FONT_SIZE_PX = 17;

/**
 * Integer line-height in px (≈ 17 × 1.7). Kept as a whole number so soft-wrap
 * line boxes stay predictable across the writing column and find decorations.
 */
export const SOURCE_EDITOR_LINE_HEIGHT_PX = 29;

/** Content padding on `.cm-content` — keep find / chrome mobile overrides in sync. */
export const SOURCE_EDITOR_PADDING_PX = 20;
