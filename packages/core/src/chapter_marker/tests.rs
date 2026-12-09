use super::*;

const MULTI_CHAPTER: &str = "# Part one\n\n\
<!-- section: chapter title=\"Alpha\" -->\n\n\
First chapter body.\n\n\
<!-- section: chapter title=\"Beta\" -->\n\n\
Second chapter body.\n\n\
<!-- section: chapter title=\"Gamma\" -->\n\n\
Third chapter body.\n";

#[test]
fn rewrite_single_line() {
    let line = "<!-- section: chapter title=\"Departure\" -->";
    let updated = rewrite_chapter_marker_title(line, "Updated departure");
    assert_eq!(
        updated,
        "<!-- section: chapter title=\"Updated departure\" -->"
    );
}

#[test]
fn rewrite_escapes_quotes() {
    let line = "<!-- section: chapter title=\"Old\" -->";
    let updated = rewrite_chapter_marker_title(line, "Say \"hello\"");
    assert_eq!(updated, "<!-- section: chapter title=\"Say 'hello'\" -->");
}

#[test]
fn rewrite_non_marker_unchanged() {
    let line = "# Not a chapter";
    assert_eq!(rewrite_chapter_marker_title(line, "Nope"), line);
}

#[test]
fn move_up() {
    let updated = move_chapter_marker_line(MULTI_CHAPTER, 7, ChapterMoveDirection::Up);
    let lines = normalize_lines(&updated);
    assert_eq!(lines[4], "<!-- section: chapter title=\"Beta\" -->");
    assert_eq!(lines[5], "");
    assert_eq!(lines[6], "First chapter body.");
    assert_eq!(lines[8], "Second chapter body.");
    assert!(can_move_chapter_marker(
        MULTI_CHAPTER,
        7,
        ChapterMoveDirection::Up
    ));
}

#[test]
fn move_down() {
    let updated = move_chapter_marker_line(MULTI_CHAPTER, 3, ChapterMoveDirection::Down);
    let lines = normalize_lines(&updated);
    assert_eq!(lines[2], "First chapter body.");
    assert_eq!(lines[3], "");
    assert_eq!(lines[4], "<!-- section: chapter title=\"Alpha\" -->");
    assert_eq!(lines[6], "<!-- section: chapter title=\"Beta\" -->");
    assert!(can_move_chapter_marker(
        MULTI_CHAPTER,
        3,
        ChapterMoveDirection::Down
    ));
}

#[test]
fn move_noop_cases() {
    let only = "<!-- section: chapter title=\"Only\" -->\n\nBody\n";
    let last = "Intro\n\n<!-- section: chapter title=\"Last\" -->\n";
    let cases = [
        (only, 1, ChapterMoveDirection::Up, Some(ChapterMoveDirection::Down)),
        (last, 3, ChapterMoveDirection::Down, Some(ChapterMoveDirection::Up)),
        (MULTI_CHAPTER, 1, ChapterMoveDirection::Down, None),
    ];
    for (markdown, line, blocked, allowed) in cases {
        assert_eq!(
            move_chapter_marker_line(markdown, line, blocked),
            markdown
        );
        assert!(!can_move_chapter_marker(markdown, line, blocked));
        if let Some(dir) = allowed {
            assert!(can_move_chapter_marker(markdown, line, dir));
        }
    }
}

#[test]
fn move_by_steps() {
    let markdown = "Alpha\n\nBravo\n\n<!-- section: chapter title=\"Departure\" -->\n";
    let updated = move_chapter_marker_line_by_steps(markdown, 5, -2);
    let lines = normalize_lines(&updated);
    assert_eq!(lines[0], "<!-- section: chapter title=\"Departure\" -->");
    assert!(lines.iter().any(|l| l == "Alpha"));
    assert!(lines.iter().any(|l| l == "Bravo"));
}

#[test]
fn title_from_line() {
    assert_eq!(
        chapter_title_from_line("<!-- section: chapter title=\"Departure\" -->").as_deref(),
        Some("Departure")
    );
    assert_eq!(chapter_title_from_line("# Opening"), None);
}
