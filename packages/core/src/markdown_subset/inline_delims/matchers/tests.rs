use super::*;

#[test]
fn paired_markers_empty_bold_stays_literal() {
    assert!(match_paired_marker_prefix("****").is_none());
    assert!(match_paired_marker_prefix("____").is_none());
}

#[test]
fn paired_bold_italic_and_bold() {
    let bi = match_paired_marker_prefix("***both*** rest").expect("bi");
    assert_eq!(bi.inner, "both");
    assert!(bi.bold && bi.italic);

    let b = match_paired_marker_prefix("**bold**").expect("b");
    assert_eq!(b.inner, "bold");
    assert!(b.bold && !b.italic);
}

#[test]
fn italic_star_rejects_empty_and_newline() {
    assert!(match_italic_star_prefix("**x**").is_none());
    assert!(match_italic_star_prefix("*").is_none());
    assert!(match_italic_star_prefix("*\n*").is_none());
    let m = match_italic_star_prefix("*x* tail").expect("italic");
    assert_eq!(m.inner, "x");
    assert!(m.italic && !m.bold);
}

#[test]
fn italic_underscore_word_boundary() {
    assert!(match_italic_underscore_prefix("a_b_c", false).is_none());
    assert!(match_italic_underscore_prefix("_x_", true).is_none());
    let m = match_italic_underscore_prefix("_x_ ", false).expect("italic");
    assert_eq!(m.inner, "x");
}

#[test]
fn code_inline_prefix_rules() {
    assert!(match_code_inline_prefix("``").is_none());
    assert!(match_code_inline_prefix("`a\nb`").is_none());
    let m = match_code_inline_prefix("`a*b*c` now").expect("code");
    assert_eq!(m.inner, "a*b*c");
    assert_eq!(m.raw, "`a*b*c`");
}

#[test]
fn fence_line_bare_vs_lang() {
    let bare = match_code_fence_line("```").expect("bare");
    assert!(bare.closing);
    let lang = match_code_fence_line("```rust").expect("lang");
    assert!(!lang.closing);
    assert!(match_code_fence_line("```a`b").is_none());
}
