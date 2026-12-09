//! Destination-page markdown measure (greedy wrap + injected font advances).
//!
//! Port of `packages/shared/src/page-layout/measure-markdown-page-boxes.ts`.
//! Metrics are passed in as JSON — the core never embeds font files or tables.

mod boxes;
mod code_layout;
mod metrics;
mod parse;
mod wrap;

pub use boxes::{
    measure_markdown_page_boxes, measure_markdown_page_boxes_json,
    measure_markdown_page_boxes_with_metrics, resolve_destination_content_box_px,
    MeasureMarkdownPageBoxesResult,
};
pub use metrics::{FontAdvanceMetrics, SimpleGreedyMeasurer, TableMeasurer, TextMeasurer};
pub use parse::paragraph_measure_display;

#[cfg(test)]
mod tests;
