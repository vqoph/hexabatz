use super::*;

#[test]
fn normalize_newlines_crlf_and_cr() {
    assert_eq!(normalize_newlines("a\r\nb\rc"), "a\nb\nc");
}

#[test]
fn dialogue_line_em_dash_and_triple_hyphen() {
    assert!(is_dialogue_line("— Who is there?"));
    assert!(is_dialogue_line("--- A friend"));
    assert!(!is_dialogue_line("---- not dialogue"));
    assert!(!is_dialogue_line("plain prose"));
}

#[test]
fn canonicalize_dialogue_rewrites_triple_hyphen() {
    assert_eq!(
        canonicalize_dialogue_prefix("--- Who is there?"),
        "— Who is there?"
    );
    assert_eq!(canonicalize_dialogue_prefix("---"), "—");
    assert_eq!(canonicalize_dialogue_prefix("----"), "----");
    assert_eq!(canonicalize_dialogue_prefix("plain"), "plain");
}

#[test]
fn strip_dialogue_removes_marker() {
    assert_eq!(strip_dialogue_prefix("— Who is there?"), "Who is there?");
    assert_eq!(
        strip_dialogue_prefix("--- A friend, she said."),
        "A friend, she said."
    );
    assert_eq!(strip_dialogue_prefix("plain"), "plain");
}

#[test]
fn split_dialogue_turns_on_whitespace_before_marker() {
    assert_eq!(
        split_dialogue_turns("End. — Dial1 — Dial2"),
        vec!["End.", "— Dial1", "— Dial2"]
    );
    assert_eq!(
        split_dialogue_turns("Prose --- Turn"),
        vec!["Prose", "--- Turn"]
    );
    assert_eq!(split_dialogue_turns("word—dash"), vec!["word—dash"]);
    assert_eq!(split_dialogue_turns("   "), Vec::<String>::new());
    assert_eq!(
        split_dialogue_turns("---- not a turn"),
        vec!["---- not a turn"]
    );
}

#[test]
fn classify_and_strip_line_helpers() {
    let chapter = r#"<!-- section: chapter title="Departure" -->"#;
    assert_eq!(
        classify_markdown_line(chapter),
        MarkdownLineClass::ChapterMarker {
            title: "Departure".into(),
        }
    );
    assert!(matches!(
        classify_markdown_line(&format!("x {chapter}")),
        MarkdownLineClass::Paragraph { .. }
    ));
    assert_eq!(
        classify_markdown_line("# Title"),
        MarkdownLineClass::Heading {
            level: 1,
            content: "Title".into(),
        }
    );
    assert_eq!(
        classify_markdown_line("### Title"),
        MarkdownLineClass::Heading {
            level: 3,
            content: "Title".into(),
        }
    );
    assert!(matches!(
        classify_markdown_line("#### Title"),
        MarkdownLineClass::Paragraph { .. }
    ));
    assert_eq!(strip_heading_prefix("## Section"), "Section");
    assert_eq!(strip_list_bullet_prefix("- item"), "item");
    assert_eq!(strip_list_ordered_prefix("12. item"), "item");
    assert_eq!(strip_blockquote_prefix("> quote"), "quote");
    assert_eq!(
        classify_markdown_line("— Who?"),
        MarkdownLineClass::Dialogue {
            content: "Who?".into(),
        }
    );
    assert!(matches!(
        classify_markdown_line("plain"),
        MarkdownLineClass::Paragraph { .. }
    ));
}
