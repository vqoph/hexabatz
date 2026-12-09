//! Strip inline delimiter markers while preserving visible text.

use crate::edit_window::utf16_len;

use super::matchers::{
    match_code_inline_prefix, match_italic_star_prefix, match_italic_underscore_prefix,
    match_paired_marker_prefix,
};

fn last_char_is_alnum(s: &str) -> bool {
    s.chars()
        .last()
        .map(|c| c.is_ascii_alphanumeric())
        .unwrap_or(false)
}

fn strip_with<F>(input: &str, mut on_prefix: F) -> String
where
    F: FnMut(&str, bool) -> Option<(String, usize)>,
{
    let mut out = String::with_capacity(input.len());
    let mut byte_i = 0usize;
    let mut prev_was_alnum = false;

    while byte_i < input.len() {
        let rest = &input[byte_i..];
        if let Some((inner, consumed)) = on_prefix(rest, prev_was_alnum) {
            out.push_str(&inner);
            byte_i += consumed;
            prev_was_alnum = last_char_is_alnum(&inner);
            continue;
        }

        let ch = input[byte_i..].chars().next().unwrap();
        out.push(ch);
        byte_i += ch.len_utf8();
        prev_was_alnum = ch.is_ascii_alphanumeric();
    }

    out
}

/// Remove emphasis markers only (PR1 scope).
pub fn strip_inline_emphasis_markers(input: &str) -> String {
    strip_with(input, |rest, prev_was_alnum| {
        let em = match_paired_marker_prefix(rest)
            .or_else(|| match_italic_star_prefix(rest))
            .or_else(|| match_italic_underscore_prefix(rest, prev_was_alnum))?;
        let consumed = em.raw.len();
        Some((em.inner, consumed))
    })
}

/// Remove emphasis and inline-code markers (full inline subset).
pub fn strip_inline_markers(input: &str) -> String {
    strip_with(input, |rest, prev_was_alnum| {
        if let Some(code) = match_code_inline_prefix(rest) {
            let consumed = code.raw.len();
            return Some((code.inner, consumed));
        }
        let em = match_paired_marker_prefix(rest)
            .or_else(|| match_italic_star_prefix(rest))
            .or_else(|| match_italic_underscore_prefix(rest, prev_was_alnum))?;
        let consumed = em.raw.len();
        Some((em.inner, consumed))
    })
}

/// UTF-16 spans in [`strip_inline_markers`] output that originated from inline code.
pub fn inline_code_display_utf16_ranges(input: &str) -> Vec<(usize, usize)> {
    let mut ranges: Vec<(usize, usize)> = Vec::new();
    let mut byte_i = 0usize;
    let mut display_utf16 = 0usize;
    let mut prev_was_alnum = false;

    while byte_i < input.len() {
        let rest = &input[byte_i..];
        if let Some(code) = match_code_inline_prefix(rest) {
            let start = display_utf16;
            display_utf16 += utf16_len(&code.inner);
            ranges.push((start, display_utf16));
            byte_i += code.raw.len();
            prev_was_alnum = last_char_is_alnum(&code.inner);
            continue;
        }
        if let Some(em) = match_paired_marker_prefix(rest)
            .or_else(|| match_italic_star_prefix(rest))
            .or_else(|| match_italic_underscore_prefix(rest, prev_was_alnum))
        {
            display_utf16 += utf16_len(&em.inner);
            byte_i += em.raw.len();
            prev_was_alnum = last_char_is_alnum(&em.inner);
            continue;
        }

        let ch = input[byte_i..].chars().next().unwrap();
        display_utf16 += ch.len_utf16();
        byte_i += ch.len_utf8();
        prev_was_alnum = ch.is_ascii_alphanumeric();
    }

    ranges
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strip_emphasis_only_leaves_backticks() {
        assert_eq!(strip_inline_emphasis_markers("**a_b**"), "a_b");
        assert_eq!(strip_inline_emphasis_markers("a_b_c"), "a_b_c");
        assert_eq!(strip_inline_emphasis_markers("****"), "****");
        assert_eq!(strip_inline_emphasis_markers("call `foo` now"), "call `foo` now");
    }

    #[test]
    fn strip_markers_removes_emphasis_and_code() {
        assert_eq!(strip_inline_markers("`foo`"), "foo");
        assert_eq!(strip_inline_markers("call `a*b*c` now"), "call a*b*c now");
        assert_eq!(strip_inline_markers("**bold** and `x`"), "bold and x");
    }

    #[test]
    fn inline_code_display_ranges_cover_code_inners() {
        let ranges = inline_code_display_utf16_ranges("call `foo` now");
        assert_eq!(ranges, vec![(5, 8)]);
    }
}
