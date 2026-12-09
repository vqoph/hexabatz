use super::*;
use pretty_assertions::assert_eq;

const LINE_HEIGHT: f64 = 20.0;
const PAGE_HEIGHT: f64 = 100.0;

fn block(pos: usize, line_count: usize) -> PaginationBox {
    PaginationBox::block(pos, line_count as f64 * LINE_HEIGHT)
}

fn full_page(pos: usize) -> PaginationBox {
    PaginationBox {
        pos,
        height_px: PAGE_HEIGHT,
        spacing_before_px: 0.0,
        splittable: false,
        keep_with_next: false,
        occupy_full_page: true,
        kind: None,
    }
}

fn heading(pos: usize) -> PaginationBox {
    PaginationBox {
        pos,
        height_px: LINE_HEIGHT,
        spacing_before_px: 0.0,
        splittable: false,
        keep_with_next: true,
        occupy_full_page: false,
        kind: None,
    }
}

fn endnotes(pos: usize, height_px: f64) -> PaginationBox {
    PaginationBox {
        pos,
        height_px,
        spacing_before_px: 0.0,
        splittable: true,
        keep_with_next: false,
        occupy_full_page: false,
        kind: Some(PaginationBreakKind::Endnotes),
    }
}

fn lines_of(pos: usize, line_count: usize) -> Vec<PaginationLine> {
    (0..line_count)
        .map(|index| PaginationLine {
            pos: pos + 1 + index,
            top_px: index as f64 * LINE_HEIGHT,
            bottom_px: (index + 1) as f64 * LINE_HEIGHT,
        })
        .collect()
}

fn paginate(
    boxes: &[PaginationBox],
    lines_for: Option<&dyn Fn(usize) -> Vec<PaginationLine>>,
) -> PaginationResult {
    paginate_document(PaginationInput {
        boxes,
        content_height_px: PAGE_HEIGHT,
        lines_for,
        min_lines_before: 2,
        min_lines_after: 2,
    })
}

#[test]
fn empty_and_short() {
    assert_eq!(paginate(&[], None).page_count, 1);

    let boxes = [block(0, 3)];
    let short = paginate(&boxes, Some(&|_| lines_of(0, 3)));
    assert_eq!(short.breaks.len(), 0);
    assert_eq!(short.page_count, 1);
}

#[test]
fn long_paragraph_splits() {
    let boxes = [block(0, 12)];
    let split = paginate(&boxes, Some(&|_| lines_of(0, 12)));
    assert_eq!(split.breaks.len(), 2);
    assert_eq!(split.page_count, 3);
    assert_eq!(split.breaks[0].pos, 6);
    assert_eq!(split.breaks[1].pos, 11);
}

#[test]
fn chapter_full_page_does_not_emit_phantom_break_at_page_top() {
    let boxes = [block(0, 12), full_page(100), heading(200)];
    let result = paginate(
        &boxes,
        Some(&|index| {
            if index == 0 {
                lines_of(0, 12)
            } else {
                Vec::new()
            }
        }),
    );
    assert!(
        result.breaks.iter().any(|page_break| page_break.pos == 200),
        "chapter body must hand off at the following heading"
    );
    assert!(
        result
            .breaks
            .iter()
            .all(|page_break| page_break.trailing_space_px < PAGE_HEIGHT * 0.75),
        "no break should carry a phantom full-page trailing spacer"
    );
}

#[test]
fn chapter_full_page_skips_marker_break_when_already_at_page_top() {
    let boxes = [
        full_page(0),
        PaginationBox {
            pos: 50,
            height_px: 0.0,
            spacing_before_px: 0.0,
            splittable: false,
            keep_with_next: true,
            occupy_full_page: false,
            kind: None,
        },
        full_page(100),
        heading(200),
    ];
    let result = paginate(&boxes, None);
    assert!(
        !result
            .breaks
            .iter()
            .any(|page_break| page_break.pos == 100),
        "second chapter marker already at page top must not emit a marker break"
    );
    assert_eq!(result.breaks[0].pos, 50);
    assert_eq!(result.breaks[1].pos, 200);
    assert_eq!(result.page_count, 3);
}

#[test]
fn chapter_full_page_starts_fresh_page_after_short_front_matter() {
    let boxes = [block(0, 1), full_page(100), heading(200)];
    let result = paginate(
        &boxes,
        Some(&|index| {
            if index == 0 {
                lines_of(0, 1)
            } else {
                Vec::new()
            }
        }),
    );
    assert_eq!(result.page_count, 3);
    assert_eq!(result.breaks[0].pos, 100);
    assert!(
        result.breaks[0].trailing_space_px > PAGE_HEIGHT * 0.5,
        "short front matter must break before the chapter sheet"
    );
    assert_eq!(result.breaks[1].pos, 200);
}

#[test]
fn chapter_full_page_keeps_following_spacing_on_next_page() {
    // After a full-page chapter, heading spacing_before must still consume
    // room on the following sheet. Skipping it (opening at heading top)
    // would let heading + next block fit when they should not.
    let boxes = [
        full_page(0),
        PaginationBox {
            pos: 100,
            height_px: PAGE_HEIGHT * 0.4,
            spacing_before_px: PAGE_HEIGHT * 0.3,
            splittable: false,
            keep_with_next: false,
            occupy_full_page: false,
            kind: None,
        },
        PaginationBox {
            pos: 200,
            height_px: PAGE_HEIGHT * 0.4,
            spacing_before_px: 0.0,
            splittable: false,
            keep_with_next: false,
            occupy_full_page: false,
            kind: None,
        },
    ];
    let result = paginate(&boxes, None);
    assert!(
        result.breaks.iter().any(|page_break| page_break.pos == 100),
        "chapter body must hand off at the following heading"
    );
    assert!(
        result.breaks.iter().any(|page_break| page_break.pos == 200),
        "spacing after a full-page chapter must consume room on the following sheet"
    );
}

#[test]
fn chapter_full_page_pads_endnotes_before_marker_not_at_marker() {
    let boxes = [
        block(0, 12),
        endnotes(50, PAGE_HEIGHT * 2.0),
        full_page(100),
        heading(200),
    ];
    let result = paginate(
        &boxes,
        Some(&|index| match index {
            0 => lines_of(0, 12),
            1 => lines_of(50, 40),
            _ => Vec::new(),
        }),
    );
    assert!(
        !result
            .breaks
            .iter()
            .any(|page_break| page_break.pos == 100),
        "chapter padding must not stack a spacer before the marker when endnotes precede"
    );
}
