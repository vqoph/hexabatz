use super::*;
use crate::edit_window::{slice_utf16, utf16_len};
use pretty_assertions::assert_eq;

fn match_text(md: &str, m: &FindMatch) -> String {
    m.segments
        .iter()
        .map(|s| {
            slice_utf16(
                md,
                Utf16Range {
                    location: s.location as usize,
                    length: s.length as usize,
                },
            )
        })
        .collect()
}

#[test]
fn finds_visible_text_ignoring_markdown_syntax() {
    let md = "Hello **bold** world";
    let matches = find_visible_text(md, "bold", false);
    assert_eq!(matches.len(), 1);
    assert_eq!(matches[0].segments.len(), 1);
    assert_eq!(match_text(md, &matches[0]), "bold");
}

#[test]
fn finds_case_insensitive() {
    let md = "Hello World";
    assert_eq!(find_visible_text(md, "world", false).len(), 1);
    assert!(find_visible_text(md, "WORLD", true).is_empty());
}

#[test]
fn replaces_single_match() {
    let md = "Hello **bold** text";
    let next = replace_visible_match(md, 0, "bold", "strong", false);
    assert!(next.contains("strong"));
    assert!(!next.contains("**bold**"));
}

#[test]
fn replaces_all_matches() {
    let md = "cat and cat";
    let next = replace_all_visible_matches(md, "cat", "dog", false);
    assert_eq!(next, "dog and dog");
}

#[test]
fn finds_in_heading() {
    let md = "# Opening\n\nBody text.";
    let matches = find_visible_text(md, "Opening", false);
    assert_eq!(matches.len(), 1);
}

#[test]
fn matches_inside_emphasis() {
    for md in [
        "Tarte **aux** fraise",
        "Tarte aux *fraise*",
        "Tarte aux _fraise_",
    ] {
        assert_eq!(find_visible_text(md, "fraise", false).len(), 1, "{md}");
    }
}

#[test]
fn caps_matches_at_max_find_matches() {
    let md = (0..MAX_FIND_MATCHES + 1)
        .map(|_| "x")
        .collect::<Vec<_>>()
        .join(" ");
    let matches = find_visible_text(&md, "x", false);
    assert_eq!(matches.len(), MAX_FIND_MATCHES);
}

#[test]
fn find_in_range_returns_absolute_offsets() {
    let prefix = "aaaa ";
    let needle = "target";
    let md = format!("{prefix}{needle} trailing");
    let range = Utf16Range {
        location: utf16_len(prefix),
        length: utf16_len(needle),
    };
    let matches = find_visible_text_in_range(&md, "target", false, range);
    assert_eq!(matches.len(), 1);
    assert_eq!(matches[0].segments.len(), 1);
    assert_eq!(
        matches[0].segments[0].location as usize,
        utf16_len(prefix)
    );
    assert_eq!(match_text(&md, &matches[0]), "target");
}

#[test]
fn find_in_range_empty_query_or_range_returns_empty() {
    let md = "hello world";
    assert!(find_visible_text_in_range(
        md,
        "",
        false,
        Utf16Range {
            location: 0,
            length: 5
        }
    )
    .is_empty());
    assert!(find_visible_text_in_range(
        md,
        "hello",
        false,
        Utf16Range {
            location: 0,
            length: 0
        }
    )
    .is_empty());
}

#[test]
fn find_in_range_skips_hits_outside_slice() {
    let md = "alpha beta alpha";
    let beta_start = utf16_len("alpha ");
    let matches = find_visible_text_in_range(
        md,
        "alpha",
        false,
        Utf16Range {
            location: beta_start,
            length: utf16_len("beta"),
        },
    );
    assert!(matches.is_empty());
    let second_alpha = find_visible_text_in_range(
        md,
        "alpha",
        false,
        Utf16Range {
            location: utf16_len("alpha beta "),
            length: utf16_len("alpha"),
        },
    );
    assert_eq!(second_alpha.len(), 1);
    assert_eq!(
        second_alpha[0].segments[0].location as usize,
        utf16_len("alpha beta ")
    );
}

/// Substring match needs no trailing word boundary / space.
#[test]
fn matches_at_text_boundaries() {
    let cases = [
        ("Avant. Tarte aux fraise", "EOF"),
        ("Avant. Tarte aux fraise\n", "EOL"),
        ("Avant. Tarte aux fraise\n\nSuite.", "paragraph end"),
        ("Avant. Tarte aux fraise.", "period"),
        ("Avant. Tarte aux fraise apres.", "mid-phrase"),
    ];
    for (md, label) in cases {
        assert_eq!(
            find_visible_text(md, "fraise", false).len(),
            1,
            "word @ {label}: {md:?}"
        );
        assert_eq!(
            find_visible_text(md, "tarte aux fraise", false).len(),
            1,
            "phrase @ {label}: {md:?}"
        );
    }
}

#[test]
fn soft_wrap_phrase_reports_markdown_span() {
    let soft = "Avant. Tarte aux\nfraise apres.";
    assert_eq!(find_visible_text(soft, "fraise", false).len(), 1);
    let soft_matches = find_visible_text(soft, "tarte aux fraise", false);
    assert_eq!(soft_matches.len(), 1);
    assert_eq!(match_text(soft, &soft_matches[0]), "Tarte aux\nfraise");
}

#[test]
fn double_space_phrase_keeps_absolute_offsets() {
    let md = "clause. (249) Tarte aux  fraise \n\nThe afternoon";
    let matches = find_visible_text(md, "tarte aux fraise", false);
    assert_eq!(matches.len(), 1);
    assert_eq!(match_text(md, &matches[0]), "Tarte aux  fraise");
    assert_eq!(
        matches[0].segments[0].length as usize,
        utf16_len("Tarte aux  fraise")
    );
    assert_eq!(
        matches[0].segments[0].location as usize,
        utf16_len("clause. (249) ")
    );

    let a = "clause. (249) Tarte aux  fraise \n\nThe afternoon";
    let b = "clause. (825) Tarte aux  fraise\n\nThe afternoon";
    let both = format!("{a}\n\n{b}");
    let both_matches = find_visible_text(&both, "tarte aux fraise", false);
    assert_eq!(both_matches.len(), 2);
    assert_eq!(match_text(&both, &both_matches[0]), "Tarte aux  fraise");
    assert_eq!(match_text(&both, &both_matches[1]), "Tarte aux  fraise");
    assert_eq!(
        both_matches[1].segments[0].location as usize,
        utf16_len(&format!("{a}\n\nclause. (825) "))
    );
}

#[test]
fn does_not_match_phrase_across_paragraph_break() {
    let md = "Tarte aux\n\nfraise";
    assert_eq!(find_visible_text(md, "fraise", false).len(), 1);
    assert_eq!(find_visible_text(md, "tarte aux fraise", false).len(), 0);
}
