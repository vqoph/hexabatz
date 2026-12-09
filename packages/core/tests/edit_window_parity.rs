//! Integration tests mirroring TS `edit-window.spec.ts` fixtures.

use hexabatz_core::edit_window::{
    split_on_paragraph_boundaries, utf16_len, DocumentEditWindow, DocumentSegmentIndex,
    Utf16Range, ACTIVATION_THRESHOLD_UTF16,
};
use std::fs;
use std::path::PathBuf;

#[test]
fn fallback_paragraph_boundaries() {
    let prose: String = (0..500)
        .map(|i| format!("{}{i}", "word".repeat(120)))
        .collect::<Vec<_>>()
        .join("\n\n");
    assert!(utf16_len(&prose) > ACTIVATION_THRESHOLD_UTF16);
    let index = DocumentSegmentIndex::build(&prose);
    assert!(index.count() >= 2);
    for range in index.ranges().iter().take(index.count().saturating_sub(1)) {
        let end = range.end();
        let slice = hexabatz_core::edit_window::slice_utf16(
            &prose,
            Utf16Range {
                location: end.saturating_sub(2),
                length: 2,
            },
        );
        assert_eq!(slice, "\n\n");
    }
}

#[test]
fn fixture_500p_twelve_chapters_and_splice() {
    let fixture_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("fixtures")
        .join("corpus")
        .join("long-doc-500p.md");
    let fixture = fs::read_to_string(&fixture_path).expect("500p fixture");
    let chapter_index = DocumentSegmentIndex::build(&fixture);
    assert_eq!(chapter_index.count(), 12);
    let covered: usize = chapter_index.ranges().iter().map(|r| r.length).sum();
    assert_eq!(covered, utf16_len(&fixture));

    let mut window =
        DocumentEditWindow::make(&fixture, 200_000).expect("window for large fixture");
    let prefix = hexabatz_core::edit_window::slice_utf16(
        &fixture,
        Utf16Range {
            location: 0,
            length: window.mounted_absolute_range().location,
        },
    );
    let suffix_start = window.mounted_absolute_range().end();
    let suffix = hexabatz_core::edit_window::slice_utf16(
        &fixture,
        Utf16Range {
            location: suffix_start,
            length: utf16_len(&fixture) - suffix_start,
        },
    );
    let spliced = format!("{}\n\nEDIT_MARKER\n", window.mounted_markdown());
    window.splice(&spliced);
    assert!(window.full_content().contains("EDIT_MARKER"));
    assert!(window.full_content().starts_with(&prefix));
    assert!(window.full_content().ends_with(&suffix));

    window.focus_global_line(50);
    assert!(window.local_line(50).is_some());
}

#[test]
fn huge_chapter_subdivides() {
    let huge_body = "paragraph text goes here.\n\n".repeat(8_000);
    let huge_markdown = format!(
        "<!-- section: chapter title=\"Tiny\" -->\n\nShort.\n\n<!-- section: chapter title=\"Huge\" -->\n\n{huge_body}\n\n<!-- section: chapter title=\"After\" -->\n\nTail."
    );
    let huge_index = DocumentSegmentIndex::build(&huge_markdown);
    assert!(huge_index.count() > 3);

    let split = split_on_paragraph_boundaries(
        Utf16Range {
            location: 0,
            length: utf16_len(&huge_markdown),
        },
        &huge_markdown,
        60_000,
    );
    assert!(split.len() >= 2);
}
