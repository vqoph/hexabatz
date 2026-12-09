//! Page-layout geometry, pagination, and measure.
//! Port of `packages/shared/src/page-layout/`.
//! Measure takes injected [`FontAdvanceMetrics`] JSON — no fonts in the binary.

mod geometry;
mod measure;
mod pagination;

pub use geometry::{
    resolve_document_page_layout, resolve_document_page_layout_json, resolve_page_geometry,
    resolve_page_geometry_json, resolve_page_preview_geometry, resolve_page_preview_geometry_json,
    resolve_page_preview_scale, resolve_page_preview_scale_json, resolve_page_typography,
    resolve_page_typography_json, DocumentPageLayout, ResolvedPageGeometry,
    ResolvedPagePreviewGeometry, ResolvedPageTypography, A4_CONTENT_WIDTH_MM, CSS_PX_PER_MM,
    CSS_PX_PER_PT, PAGE_BODY_SIZE_PT_MAX, PAGE_BODY_SIZE_PT_MIN, PAGE_LAYOUT_MAX_MM,
    PAGE_LAYOUT_MIN_MM, PAGE_MARGIN_MAX_MM, PAGE_MARGIN_MIN_MM, PAGE_PREVIEW_FIT_RATIO,
    PAGE_PREVIEW_MAX_BODY_PX, PAGE_PREVIEW_TARGET_BODY_PX, POCKET_CONTENT_WIDTH_MM,
};
pub use measure::{
    measure_markdown_page_boxes, measure_markdown_page_boxes_json,
    measure_markdown_page_boxes_with_metrics, paragraph_measure_display,
    resolve_destination_content_box_px, FontAdvanceMetrics, MeasureMarkdownPageBoxesResult,
    SimpleGreedyMeasurer, TableMeasurer, TextMeasurer,
};
pub use pagination::{
    endnotes_page_range, paginate_document, paginate_document_json, PaginationBox, PaginationBreak,
    PaginationInput, PaginationLine, PaginationResult,
};
