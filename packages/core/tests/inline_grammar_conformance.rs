//! Inline grammar conformance (editor markdown subset).

use hexabatz_core::document_find::find_visible_text;
use hexabatz_core::markdown_subset::{
    parse_inline_spans, strip_inline_emphasis_markers, strip_inline_markers,
};
use hexabatz_core::page_layout::paragraph_measure_display;


#[test]
fn empty_quad_star_stays_literal_everywhere() {
    let md = "prefix **** suffix";
    assert_eq!(strip_inline_emphasis_markers(md), md);
    assert_eq!(strip_inline_markers(md), md);
    assert_eq!(paragraph_measure_display(md), md);
    let spans = parse_inline_spans(md);
    assert_eq!(spans.len(), 1);
    assert_eq!(spans[0].text, md);
    assert_eq!(find_visible_text(md, "prefix", false).len(), 1);
    assert_eq!(find_visible_text(md, "suffix", false).len(), 1);
}

#[test]
fn bold_italic_triple_star() {
    let md = "see ***both*** here";
    assert_eq!(strip_inline_markers(md), "see both here");
    let spans = parse_inline_spans(md);
    assert!(spans.iter().any(|s| s.text == "both" && s.bold && s.italic));
    assert_eq!(find_visible_text(md, "both", false).len(), 1);
}

#[test]
fn underscore_snake_case_not_emphasis() {
    let md = "a_b_c and _x_";
    assert_eq!(strip_inline_markers(md), "a_b_c and x");
    assert!(!parse_inline_spans(md).iter().any(|s| s.text == "a_b_c" && s.italic));
}

#[test]
fn bold_contains_underscore() {
    let md = "**a_b**";
    assert_eq!(strip_inline_markers(md), "a_b");
    let span = parse_inline_spans(md).into_iter().find(|s| s.bold).expect("bold");
    assert_eq!(span.text, "a_b");
}

#[test]
fn code_md_fixture_inline_and_fence() {
    let md = include_str!("../../fixtures/corpus/editor-roundtrip/code.md");
    assert!(strip_inline_markers(md).contains("call foo now"));
    assert!(strip_inline_markers(md).contains("a*b*c"));
    assert!(md.contains("```"));
    assert!(paragraph_measure_display("call `foo` now").contains("call foo now"));
}