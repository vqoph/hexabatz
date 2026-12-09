use super::*;
use pretty_assertions::assert_eq;

#[test]
fn inline_spans_parsing() {
    let spans = parse_inline_spans("See [docs](https://x.test) and **bold**.");
    assert_eq!(spans.len(), 3);
    assert_eq!(spans[0].text, "See docs and ");
    assert_eq!(spans[1].text, "bold");
    assert!(spans[1].bold);
    assert_eq!(spans[2].text, ".");
}

#[test]
fn inline_spans_emphasis_before_note_link() {
    let spans = parse_inline_spans("Hello **world** [1](note:abc).");
    assert!(spans.iter().any(|s| s.text == "world" && s.bold));
    let note = spans
        .iter()
        .find(|s| s.note_id.as_deref() == Some("abc"))
        .expect("note link span");
    assert_eq!(note.text, "1");
}
