//! Lightweight plain-text extraction for document list previews.
//! Port of `packages/shared/src/markdown/plain-preview.ts`.

use crate::markdown_subset::{
    chapter_line_re, heading_line_re, is_dialogue_line, link_re, list_bullet_re, list_numbered_re,
    normalize_newlines, quote_re, strip_dialogue_prefix, strip_inline_markers,
};
use regex::Regex;
use std::sync::OnceLock;

fn mid_atx_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    // V1 subset is H1–H3; strip mid-line ATX markers in that range only.
    RE.get_or_init(|| Regex::new(r"(^|\s)#{1,3}\s+").unwrap())
}

fn whitespace_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\s+").unwrap())
}

fn multi_newline_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\n{3,}").unwrap())
}

/// Strip editor markdown subset markers for list previews (no full parser).
///
/// When `keep_newlines` is `false` (default for list cards), collapse all
/// whitespace to single spaces. When `true`, preserve line breaks (collapse
/// runs of 3+ newlines to a blank line) for UI chrome that needs structure.
pub fn to_plain_preview(markdown: &str, keep_newlines: bool) -> String {
    let mut text = normalize_newlines(markdown);

    text = text
        .split('\n')
        .map(|line| {
            let trimmed = line.trim();
            if let Some(caps) = chapter_line_re().captures(trimmed) {
                return caps.get(1).map(|m| m.as_str()).unwrap_or("").to_string();
            }

            let mut out = line.to_string();
            if let Some(caps) = heading_line_re().captures(&out) {
                out = caps.get(2).map(|m| m.as_str()).unwrap_or("").to_string();
            } else if quote_re().is_match(&out) {
                out = quote_re().replace(&out, "").into_owned();
            }

            if is_dialogue_line(&out) {
                out = strip_dialogue_prefix(&out);
            }

            if list_bullet_re().is_match(&out) {
                out = list_bullet_re().replace(&out, "").into_owned();
            }
            if list_numbered_re().is_match(&out) {
                out = list_numbered_re().replace(&out, "").into_owned();
            }
            out
        })
        .collect::<Vec<_>>()
        .join("\n");

    text = mid_atx_re().replace_all(&text, "$1").into_owned();
    text = link_re().replace_all(&text, "$1").into_owned();
    text = strip_inline_markers(&text);

    if keep_newlines {
        multi_newline_re()
            .replace_all(text.trim(), "\n\n")
            .into_owned()
    } else {
        whitespace_re()
            .replace_all(text.trim(), " ")
            .into_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_emphasis_and_links() {
        assert_eq!(
            to_plain_preview("This has **bold** and *italic* words.", false),
            "This has bold and italic words."
        );
        assert_eq!(
            to_plain_preview("See [Hexabatz](https://example.com) for more.", false),
            "See Hexabatz for more."
        );
    }

    #[test]
    fn strips_structure() {
        assert_eq!(
            to_plain_preview("# Title\n\n## Section\n\n- Alpha\n1. First", false),
            "Title Section Alpha First"
        );
        assert_eq!(to_plain_preview("   ", false), "");
        assert_eq!(
            to_plain_preview("— Who is there?\n\n--- A friend, she said.", false),
            "Who is there? A friend, she said."
        );
    }

    #[test]
    fn strips_chapter_marker_title() {
        assert_eq!(
            to_plain_preview(r#"<!-- section: chapter title="Departure" -->"#, false),
            "Departure"
        );
    }

    #[test]
    fn keep_newlines_preserves_line_breaks() {
        assert_eq!(
            to_plain_preview("# Title\n\n## Section\n\n- Alpha\n1. First", true),
            "Title\n\nSection\n\nAlpha\nFirst"
        );
        assert_eq!(
            to_plain_preview("— Who is there?\n\n--- A friend, she said.", true),
            "Who is there?\n\nA friend, she said."
        );
    }
}
