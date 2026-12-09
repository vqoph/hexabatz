/**
 * Match web `DocumentGridCard` `aspect-[2/3]` so captured PNGs fill the face
 * without letterboxing (plain / poem text previews and publication covers).
 */
export const THUMBNAIL_CARD_ASPECT_RATIO = 2 / 3;

/** Bump when preview CSS/layout changes so stored thumbnails regenerate. */
export const PREVIEW_RENDER_STYLE_VERSION = 4;
