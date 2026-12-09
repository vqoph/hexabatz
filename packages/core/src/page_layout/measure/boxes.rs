//! Assemble pagination boxes from parsed + wrapped markdown.

use crate::page_layout::geometry::{
    resolve_document_page_layout, resolve_page_preview_geometry, resolve_page_typography,
    DocumentPageLayout,
};
use crate::markdown_subset::inline_code_display_utf16_ranges;
use crate::page_layout::measure::code_layout::{CODE_FONT_SCALE, CODE_LINE_HEIGHT};
use crate::page_layout::measure::metrics::{FontAdvanceMetrics, TableMeasurer, TextMeasurer};
use crate::page_layout::measure::parse::{parse_blocks, BlockKind};
use crate::page_layout::measure::wrap::{wrap_code_block_lines, wrap_lines};
use crate::page_layout::pagination::{PaginationBox, PaginationLine};
use serde::Serialize;

#[derive(Debug, Clone)]
pub struct MeasureMarkdownPageBoxesResult {
    pub boxes: Vec<PaginationBox>,
    pub lines: Vec<Vec<PaginationLine>>,
    pub content_width_px: f64,
    pub content_height_px: f64,
    pub body_size_px: f64,
    pub typography_id: String,
}

/// Destination content box size in preview px (same rounding as web CSS vars).
pub fn resolve_destination_content_box_px(layout: &DocumentPageLayout) -> (f64, f64, f64, f64) {
    let resolved = resolve_document_page_layout(
        &serde_json::to_value(layout).unwrap_or(serde_json::Value::Null),
    );
    let preview = resolve_page_preview_geometry(&resolved, None);
    (
        preview.content_width_px,
        preview.content_height_px,
        preview.body_size_px,
        preview.scale,
    )
}

fn heading_scale(level: u8) -> f64 {
    match level {
        1 => 1.5,
        2 => 1.25,
        _ => 1.1,
    }
}

/// Measure markdown blocks at destination page format using an injected measurer.
pub fn measure_markdown_page_boxes(
    markdown: &str,
    layout: &DocumentPageLayout,
    body_measurer: &dyn TextMeasurer,
    code_measurer: &dyn TextMeasurer,
    typography_id: &str,
) -> MeasureMarkdownPageBoxesResult {
    let (content_width_px, content_height_px, body_size_px, _) =
        resolve_destination_content_box_px(layout);
    let page_typography = resolve_page_typography(layout);
    let body_line_height_px = body_size_px * page_typography.line_height;
    let code_size_px = body_size_px * CODE_FONT_SCALE;
    let code_line_height_px = code_size_px * CODE_LINE_HEIGHT;

    let parsed = parse_blocks(markdown);
    let mut boxes = Vec::new();
    let mut lines_by_index: Vec<Vec<PaginationLine>> = Vec::new();

    let mut previous_margin_after_px = 0.0_f64;
    let mut is_first_box = true;

    for block in parsed {
        match block.kind {
            BlockKind::Chapter => {
                let spacing_before_px = if is_first_box {
                    0.0
                } else {
                    previous_margin_after_px
                };
                boxes.push(PaginationBox {
                    pos: block.pos,
                    height_px: content_height_px,
                    spacing_before_px,
                    splittable: false,
                    keep_with_next: false,
                    occupy_full_page: true,
                    kind: None,
                });
                lines_by_index.push(Vec::new());
                previous_margin_after_px = 0.0;
                is_first_box = false;
            }
            BlockKind::Heading => {
                let level = block.heading_level.unwrap_or(1);
                let scale = heading_scale(level);
                let font_size_px = body_size_px * scale;
                let line_height_px = font_size_px * 1.3;
                let margin_before_px = font_size_px * 1.25;
                let margin_after_px = font_size_px * 0.5;
                let spacing_before_px = if is_first_box {
                    0.0
                } else {
                    previous_margin_after_px.max(margin_before_px)
                };
                let wrapped = wrap_lines(
                    &block.raw,
                    block.pos,
                    &block.display,
                    content_width_px,
                    font_size_px,
                    false,
                    body_measurer,
                    code_measurer,
                    code_size_px,
                    &[],
                );
                let height_px = line_height_px.max(wrapped.len() as f64 * line_height_px);
                let lines: Vec<PaginationLine> = wrapped
                    .iter()
                    .enumerate()
                    .map(|(index, line)| PaginationLine {
                        pos: line.pos,
                        top_px: index as f64 * line_height_px,
                        bottom_px: (index + 1) as f64 * line_height_px,
                    })
                    .collect();
                boxes.push(PaginationBox {
                    pos: block.pos,
                    height_px,
                    spacing_before_px,
                    splittable: false,
                    keep_with_next: true,
                    occupy_full_page: false,
                    kind: None,
                });
                lines_by_index.push(lines);
                previous_margin_after_px = margin_after_px;
                is_first_box = false;
            }
            BlockKind::Code => {
                let wrapped = wrap_code_block_lines(
                    &block.raw,
                    block.pos,
                    &block.display,
                    content_width_px,
                    code_size_px,
                    code_measurer,
                );
                let height_px =
                    code_line_height_px.max(wrapped.len() as f64 * code_line_height_px);
                let spacing_before_px = if is_first_box {
                    0.0
                } else {
                    previous_margin_after_px
                };
                let lines: Vec<PaginationLine> = wrapped
                    .iter()
                    .enumerate()
                    .map(|(index, line)| PaginationLine {
                        pos: line.pos,
                        top_px: index as f64 * code_line_height_px,
                        bottom_px: (index + 1) as f64 * code_line_height_px,
                    })
                    .collect();
                boxes.push(PaginationBox {
                    pos: block.pos,
                    height_px,
                    spacing_before_px,
                    splittable: !block.display.trim().is_empty(),
                    keep_with_next: false,
                    occupy_full_page: false,
                    kind: None,
                });
                lines_by_index.push(lines);
                previous_margin_after_px = body_line_height_px * 0.5;
                is_first_box = false;
            }
            BlockKind::Paragraph => {
                let code_ranges = inline_code_display_utf16_ranges(&block.raw);
                let wrapped = wrap_lines(
                    &block.raw,
                    block.pos,
                    &block.display,
                    content_width_px,
                    body_size_px,
                    block.indent,
                    body_measurer,
                    code_measurer,
                    code_size_px,
                    &code_ranges,
                );
                let height_px =
                    body_line_height_px.max(wrapped.len() as f64 * body_line_height_px);
                let spacing_before_px = if is_first_box {
                    0.0
                } else {
                    previous_margin_after_px
                };
                let lines: Vec<PaginationLine> = wrapped
                    .iter()
                    .enumerate()
                    .map(|(index, line)| PaginationLine {
                        pos: line.pos,
                        top_px: index as f64 * body_line_height_px,
                        bottom_px: (index + 1) as f64 * body_line_height_px,
                    })
                    .collect();
                boxes.push(PaginationBox {
                    pos: block.pos,
                    height_px,
                    spacing_before_px,
                    splittable: !block.display.trim().is_empty(),
                    keep_with_next: false,
                    occupy_full_page: false,
                    kind: None,
                });
                lines_by_index.push(lines);
                previous_margin_after_px = 0.0;
                is_first_box = false;
            }
        }
    }

    MeasureMarkdownPageBoxesResult {
        boxes,
        lines: lines_by_index,
        content_width_px,
        content_height_px,
        body_size_px,
        typography_id: typography_id.to_string(),
    }
}

/// Measure with table metrics parsed from JSON.
pub fn measure_markdown_page_boxes_with_metrics(
    markdown: &str,
    layout: &DocumentPageLayout,
    metrics: &FontAdvanceMetrics,
) -> MeasureMarkdownPageBoxesResult {
    let body_measurer = TableMeasurer::new(metrics.clone());
    let code_measurer = TableMeasurer::new(metrics.resolve_code_metrics());
    measure_markdown_page_boxes(
        markdown,
        layout,
        &body_measurer,
        &code_measurer,
        &metrics.id,
    )
}

/// JSON bridge for WASM / UniFFI.
///
/// Inputs: markdown, layout JSON (`{preset,…}`), metrics JSON ([`FontAdvanceMetrics`]).
/// Output: boxes + lines + content geometry (camelCase).
pub fn measure_markdown_page_boxes_json(
    markdown: &str,
    layout_json: &str,
    metrics_json: &str,
) -> String {
    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct BoxOut {
        pos: usize,
        height_px: f64,
        spacing_before_px: f64,
        splittable: bool,
        keep_with_next: bool,
        #[serde(skip_serializing_if = "std::ops::Not::not")]
        occupy_full_page: bool,
    }
    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct LineOut {
        pos: usize,
        top_px: f64,
        bottom_px: f64,
    }
    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Out {
        boxes: Vec<BoxOut>,
        lines: Vec<Vec<LineOut>>,
        content_width_px: f64,
        content_height_px: f64,
        body_size_px: f64,
        typography_id: String,
    }

    let layout: DocumentPageLayout = serde_json::from_str(layout_json).unwrap_or_default();
    let Ok(metrics) = FontAdvanceMetrics::from_json(metrics_json) else {
        return serde_json::to_string(&Out {
            boxes: vec![],
            lines: vec![],
            content_width_px: 0.0,
            content_height_px: 0.0,
            body_size_px: 0.0,
            typography_id: String::new(),
        })
        .unwrap_or_else(|_| "{}".into());
    };

    if metrics.require_code_metrics().is_err() {
        return serde_json::to_string(&serde_json::json!({
            "error": "missing codeMetrics in font advance payload"
        }))
        .unwrap_or_else(|_| r#"{"error":"missing codeMetrics in font advance payload"}"#.into());
    }

    let result = measure_markdown_page_boxes_with_metrics(markdown, &layout, &metrics);
    let out = Out {
        boxes: result
            .boxes
            .into_iter()
            .map(|b| BoxOut {
                pos: b.pos,
                height_px: b.height_px,
                spacing_before_px: b.spacing_before_px,
                splittable: b.splittable,
                keep_with_next: b.keep_with_next,
                occupy_full_page: b.occupy_full_page,
            })
            .collect(),
        lines: result
            .lines
            .into_iter()
            .map(|box_lines| {
                box_lines
                    .into_iter()
                    .map(|l| LineOut {
                        pos: l.pos,
                        top_px: l.top_px,
                        bottom_px: l.bottom_px,
                    })
                    .collect()
            })
            .collect(),
        content_width_px: result.content_width_px,
        content_height_px: result.content_height_px,
        body_size_px: result.body_size_px,
        typography_id: result.typography_id,
    };
    serde_json::to_string(&out).unwrap_or_else(|_| "{}".into())
}
