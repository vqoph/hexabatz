use super::*;
use super::parse::display_for_paragraph;
use super::wrap::wrap_lines;
use crate::page_layout::geometry::DocumentPageLayout;
use crate::page_layout::measure::metrics::FontAdvanceMetricsTable;
use pretty_assertions::assert_eq;
use std::collections::HashMap;

/// Minimal hand-written metrics (½ em average for ASCII letters/space).
fn fixture_metrics() -> FontAdvanceMetrics {
    let mut advances = HashMap::new();
    for ch in " abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,;:!?'\"-—–"
        .chars()
    {
        advances.insert(ch.to_string(), 500.0);
    }
    let code_table = FontAdvanceMetricsTable {
        id: "jetbrains-mono-fixture".into(),
        units_per_em: 1000.0,
        advances: advances.clone(),
        fallback_advance: 500.0,
    };
    FontAdvanceMetrics {
        id: "fixture".into(),
        units_per_em: 1000.0,
        advances,
        fallback_advance: 500.0,
        code_metrics: Some(code_table),
    }
}

#[test]
fn table_measurer_sums_advances() {
    let m = TableMeasurer::new(fixture_metrics());
    // "ab" → 500+500 = 1000 units → 1.0 em → 12px at 12px size
    assert!((m.width_of("ab", 12.0) - 12.0).abs() < 1e-9);
    assert_eq!(m.width_of("", 12.0), 0.0);
    assert_eq!(m.width_of("x", 0.0), 0.0);
}

#[test]
fn measure_paragraph_and_heading() {
    let metrics = fixture_metrics();
    let layout = DocumentPageLayout::default();
    let md = "# Title\n\nHello world this is a short paragraph.\n";
    let result = measure_markdown_page_boxes_with_metrics(md, &layout, &metrics);
    assert_eq!(result.typography_id, "fixture");
    assert!(result.content_width_px > 0.0);
    assert!(result.content_height_px > 0.0);
    assert!(result.body_size_px > 0.0);
    assert_eq!(result.boxes.len(), 2);
    assert!(result.boxes[0].keep_with_next);
    assert!(!result.boxes[0].splittable);
    assert!(result.boxes[1].splittable);
    assert!(!result.lines[0].is_empty());
    assert!(!result.lines[1].is_empty());
    // Heading starts at UTF-16 0
    assert_eq!(result.boxes[0].pos, 0);
}

#[test]
fn measure_chapter_occupies_full_page() {
    let metrics = fixture_metrics();
    let layout = DocumentPageLayout::default();
    let md = r#"<!-- section: chapter title="One" -->

Body after chapter.
"#;
    let result = measure_markdown_page_boxes_with_metrics(md, &layout, &metrics);
    assert_eq!(result.boxes.len(), 2);
    assert!(result.boxes[0].occupy_full_page);
    assert!((result.boxes[0].height_px - result.content_height_px).abs() < 1e-9);
    assert!(result.lines[0].is_empty());
}

#[test]
fn measure_json_bridge() {
    let metrics_json = serde_json::to_string(&fixture_metrics()).unwrap();
    let parsed_metrics = FontAdvanceMetrics::from_json(&metrics_json).unwrap();
    assert_eq!(parsed_metrics.id, "fixture");
    assert_eq!(parsed_metrics.units_per_em, 1000.0);
    assert_eq!(parsed_metrics.fallback_advance, 500.0);
    assert_eq!(parsed_metrics.advances.get("a").copied(), Some(500.0));

    let out = measure_markdown_page_boxes_json(
        "Hello world",
        r#"{"preset":"pocket"}"#,
        &metrics_json,
    );
    let parsed: serde_json::Value = serde_json::from_str(&out).unwrap();
    assert_eq!(parsed["typographyId"], "fixture");
    assert!(parsed["boxes"].as_array().unwrap().len() >= 1);
    assert!(parsed["lines"].as_array().unwrap().len() >= 1);
    assert!(parsed["contentWidthPx"].as_f64().unwrap() > 0.0);
}

#[test]
fn display_strips_markdown_chrome() {
    assert_eq!(display_for_paragraph("**bold** and *it*"), "bold and it");
    assert_eq!(display_for_paragraph("[label](http://x)"), "label");
    assert_eq!(display_for_paragraph("--- hello"), "\u{2014} hello");
    assert_eq!(display_for_paragraph("_soft_"), "soft");
    assert_eq!(display_for_paragraph("snake_case"), "snake_case");
}

#[test]
fn bare_fence_is_a_code_block_not_paragraph() {
    let metrics = fixture_metrics();
    let layout = DocumentPageLayout::default();
    let md = "```\n# not a heading\n```\n\nAfter\n";
    let result = measure_markdown_page_boxes_with_metrics(md, &layout, &metrics);
    // Code block + trailing paragraph — heading inside fence must not be its own box.
    assert_eq!(result.boxes.len(), 2);
    assert!(result.boxes[0].splittable);
}

#[test]
fn code_block_uses_mono_metrics_when_wider_than_body() {
    let mut body_advances = HashMap::new();
    let mut code_advances = HashMap::new();
    for ch in "abcdef ".chars() {
        body_advances.insert(ch.to_string(), 400.0);
        code_advances.insert(ch.to_string(), 800.0);
    }
    let metrics = FontAdvanceMetrics {
        id: "body-fixture".into(),
        units_per_em: 1000.0,
        advances: body_advances,
        fallback_advance: 400.0,
        code_metrics: Some(FontAdvanceMetricsTable {
            id: "mono-fixture".into(),
            units_per_em: 1000.0,
            advances: code_advances,
            fallback_advance: 800.0,
        }),
    };
    let md = "```\naaaa\n```\n\nprose\n";
    let layout = DocumentPageLayout::default();
    let result = measure_markdown_page_boxes_with_metrics(md, &layout, &metrics);
    let wide_mono = result
        .boxes
        .iter()
        .map(|b| b.height_px)
        .fold(0.0_f64, f64::max);
    let uniform = FontAdvanceMetrics {
        code_metrics: Some(FontAdvanceMetricsTable {
            id: "mono-fixture".into(),
            units_per_em: 1000.0,
            advances: metrics.advances.clone(),
            fallback_advance: 400.0,
        }),
        ..metrics.clone()
    };
    let narrow = measure_markdown_page_boxes_with_metrics(md, &layout, &uniform);
    let narrow_max = narrow
        .boxes
        .iter()
        .map(|b| b.height_px)
        .fold(0.0_f64, f64::max);
    assert!(wide_mono >= narrow_max);
}

#[test]
fn wrap_respects_narrow_width() {
    let metrics = fixture_metrics();
    let measurer = TableMeasurer::new(metrics);
    // Each letter is 0.5em; at 10px → 5px per char. Width 20 → ~4 chars/line.
    let lines = wrap_lines(
        "aaaa bbbb cccc",
        0,
        "aaaa bbbb cccc",
        20.0,
        10.0,
        false,
        &measurer,
        &measurer,
        9.0,
        &[],
    );
    assert!(lines.len() >= 3);
    assert_eq!(lines[0].pos, 0);
}
