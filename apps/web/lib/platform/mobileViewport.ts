/**
 * Phone-width **browser viewport** breakpoint (not editor chrome / toolbar width).
 *
 * Keep in sync with co-located CSS:
 * - `RichTextEditor/styles/document-mobile-full-bleed.css` (`[data-mobile-editor]` + `.public-document-reader` `@media`)
 * - `RichTextEditor/styles/` mobile chrome (`[data-mobile-editor]` from `useMobileEditorLayout`)
 *
 * Format-toolbar group collapse at 1044px is separate — see `editorChromeBreakpoints.ts`.
 */
export const MOBILE_VIEWPORT_MAX_WIDTH_PX = 767;

export const MOBILE_VIEWPORT_MQ = `(max-width: ${MOBILE_VIEWPORT_MAX_WIDTH_PX}px)`;
