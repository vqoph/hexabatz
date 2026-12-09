//! Prefix matchers for the Pandoc-like pack wire.
//!
//! Parse order for tildes follows Pandoc: strikethrough (`~~…~~`) before
//! subscript (`~…~`).

use regex::Regex;
use std::sync::OnceLock;

use crate::edit_window::utf16_len;

use super::types::{PandocCitationMatch, PandocDelimitedMatch};

fn strike_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    // Pandoc / GFM: double tilde only (not a single ~ used for subscript).
    RE.get_or_init(|| Regex::new(r"^~~([^~\n]+?)~~").unwrap())
}

fn superscript_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^\^([^\^\n]+?)\^").unwrap())
}

fn smallcaps_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^\[([^\]]+)\]\{\.smallcaps\}").unwrap())
}

fn underline_span_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^\[([^\]]+)\]\{\.underline\}").unwrap())
}

fn math_inline_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    // Single $…$; do not claim display $$…$$.
    RE.get_or_init(|| Regex::new(r"^\$([^\$\n]+?)\$").unwrap())
}

fn math_block_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    // Display math: $$…$$ on one line or with surrounding newlines.
    RE.get_or_init(|| Regex::new(r"^\$\$\s*\n?([\s\S]*?)\n?\s*\$\$").unwrap())
}

fn citation_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    // [@key] or [@key, locator] — distinct from note links [N](note:id).
    RE.get_or_init(|| Regex::new(r"^\[@([A-Za-z0-9][A-Za-z0-9_:.+-]*)(?:,\s*([^\]]+))?\]").unwrap())
}

fn delimited_match(re: &Regex, src: &str) -> Option<PandocDelimitedMatch> {
    let caps = re.captures(src)?;
    let full = caps.get(0)?;
    if full.start() != 0 {
        return None;
    }
    let text = caps.get(1)?.as_str();
    if text.is_empty() {
        return None;
    }
    Some(PandocDelimitedMatch {
        raw: full.as_str().to_string(),
        text: text.to_string(),
    })
}

/// Match `~~struck~~` at the start of `src`.
pub fn match_strikethrough_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    delimited_match(strike_re(), src)
}

/// Match `~sub~` at the start of `src` (after strikethrough in Pandoc order).
///
/// Implemented without regex lookaround (`regex` crate limitation): refuse
/// `~~` openings and require the closing `~` not to be part of `~~`.
pub fn match_subscript_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    if !src.starts_with('~') || src.starts_with("~~") {
        return None;
    }
    let after_open = &src[1..];
    let mut end = None;
    let bytes = after_open.as_bytes();
    let mut i = 0usize;
    while i < bytes.len() {
        if bytes[i] == b'\n' {
            return None;
        }
        if bytes[i] == b'~' {
            // Closing must be a single tilde (not the start of ~~).
            let next_is_tilde = bytes.get(i + 1) == Some(&b'~');
            if !next_is_tilde {
                end = Some(i);
                break;
            }
            // `~~` inside body — keep scanning past this pair opener.
        }
        i += 1;
    }
    let end = end?;
    let text = &after_open[..end];
    if text.is_empty() {
        return None;
    }
    let raw_len = 1 + end + 1;
    Some(PandocDelimitedMatch {
        raw: src[..raw_len].to_string(),
        text: text.to_string(),
    })
}

/// Match `^sup^` at the start of `src`.
pub fn match_superscript_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    delimited_match(superscript_re(), src)
}

/// Match `[text]{.smallcaps}` at the start of `src`.
pub fn match_smallcaps_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    delimited_match(smallcaps_re(), src)
}

/// Match `[text]{.underline}` at the start of `src`.
pub fn match_underline_span_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    delimited_match(underline_span_re(), src)
}

/// Match inline `$latex$` at the start of `src` (not display `$$`).
pub fn match_math_inline_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    if src.starts_with("$$") {
        return None;
    }
    delimited_match(math_inline_re(), src)
}

/// Match display `$$…$$` at the start of `src` (block-oriented).
pub fn match_math_block_prefix(src: &str) -> Option<PandocDelimitedMatch> {
    let caps = math_block_re().captures(src)?;
    let full = caps.get(0)?;
    if full.start() != 0 {
        return None;
    }
    let text = caps.get(1)?.as_str().trim();
    if text.is_empty() {
        return None;
    }
    Some(PandocDelimitedMatch {
        raw: full.as_str().to_string(),
        text: text.to_string(),
    })
}

/// Match `[@key]` / `[@key, locator]` at the start of `src`.
pub fn match_citation_prefix(src: &str) -> Option<PandocCitationMatch> {
    let caps = citation_re().captures(src)?;
    let full = caps.get(0)?;
    if full.start() != 0 {
        return None;
    }
    let key = caps.get(1)?.as_str();
    if key.is_empty() {
        return None;
    }
    let locator = caps
        .get(2)
        .map(|m| m.as_str().trim())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    Some(PandocCitationMatch {
        raw: full.as_str().to_string(),
        key: key.to_string(),
        locator,
    })
}

/// UTF-16 code-unit index of the next Pandoc-pack delimiter start, or `-1`.
///
/// TipTap/marked `start` callbacks index JavaScript strings (UTF-16 code units).
/// For BMP text that matches `str::chars` count — **not** a UTF-8 byte offset.
/// Non-BMP scalars (emoji, etc.) are two UTF-16 units each, so we use
/// [`utf16_len`] rather than `chars().count()`.
pub fn pandoc_inline_start(src: &str, kind: &str) -> i32 {
    let needle = match kind {
        "strike" | "strikethrough" => "~~",
        "subscript" => "~",
        "superscript" => "^",
        "smallcaps" | "underline" | "citation" => "[",
        "mathInline" => "$",
        "mathBlock" => "$$",
        _ => return -1,
    };
    match src.find(needle) {
        Some(byte_i) => utf16_len(&src[..byte_i]) as i32,
        None => -1,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::markdown_subset::pandoc::emit_superscript;

    #[test]
    fn strike_before_subscript_on_same_line() {
        let line = "keep ~~draft~~ and H~2~O apart";
        let strike_at = line.find("~~").unwrap();
        let sub_at = line.find("~2~").unwrap();
        assert!(strike_at < sub_at);

        let after_keep = &line[strike_at..];
        let strike = match_strikethrough_prefix(after_keep).expect("strike");
        assert_eq!(strike.text, "draft");
        assert_eq!(strike.raw, "~~draft~~");

        let after_h = &line[line.find('H').unwrap() + 1..];
        assert!(match_strikethrough_prefix(after_h).is_none());
        let sub = match_subscript_prefix(after_h).expect("sub");
        assert_eq!(sub.text, "2");
        assert_eq!(sub.raw, "~2~");
    }

    #[test]
    fn subscript_refuses_double_tilde() {
        assert!(match_subscript_prefix("~~draft~~").is_none());
        assert!(match_strikethrough_prefix("~~draft~~").is_some());
    }

    #[test]
    fn superscript_and_spans() {
        let sup = match_superscript_prefix("^2^; more").expect("sup");
        assert_eq!(sup.text, "2");

        let sc = match_smallcaps_prefix("[small caps]{.smallcaps} x").expect("sc");
        assert_eq!(sc.text, "small caps");

        let ul = match_underline_span_prefix("[underlined]{.underline}.").expect("ul");
        assert_eq!(ul.text, "underlined");
    }

    #[test]
    fn superscript_letter_body_adjacent_to_letters() {
        // Ordinals like XXI^ieme^ — letters on both sides of the delimiters.
        let after = "XXI^ieme^ siecle";
        let at = pandoc_inline_start(after, "superscript");
        assert_eq!(at, 3);
        let byte = after
            .char_indices()
            .nth(at as usize)
            .map(|(i, _)| i)
            .expect("byte");
        let sup = match_superscript_prefix(&after[byte..]).expect("sup");
        assert_eq!(sup.text, "ieme");
        assert_eq!(sup.raw, "^ieme^");
        assert_eq!(emit_superscript("ieme"), "^ieme^");
    }

    #[test]
    fn superscript_start_is_utf16_index_not_utf8_byte() {
        // Accents before ^ make UTF-8 byte index > JS/UTF-16 index (live doc repro).
        let line = "peut-être XXI^ieme^ siècle";
        let at = pandoc_inline_start(line, "superscript");
        // UTF-16/chars: peut-être␠XXI = 13; UTF-8 bytes to ^ would be 15
        assert_eq!(at, 13);
        let byte = line
            .char_indices()
            .nth(at as usize)
            .map(|(i, _)| i)
            .expect("byte");
        assert_eq!(&line[byte..byte + 1], "^");
        let sup = match_superscript_prefix(&line[byte..]).expect("sup");
        assert_eq!(sup.text, "ieme");
    }

    #[test]
    fn superscript_start_counts_non_bmp_as_two_utf16_units() {
        // U+1F680 ROCKET is one scalar, two UTF-16 code units (JS `.length`).
        let line = "🚀XXI^ieme^";
        let at = pandoc_inline_start(line, "superscript");
        // chars: 🚀XXI = 4; UTF-16 units = 5
        assert_eq!(at, 5);
        assert_ne!(at, line.find('^').map(|b| line[..b].chars().count()).unwrap() as i32);
    }

    #[test]
    fn math_inline_vs_block() {
        assert!(match_math_inline_prefix("$$x$$").is_none());
        let inline = match_math_inline_prefix("$E = mc^2$.").expect("inline");
        assert_eq!(inline.text, "E = mc^2");

        let block = match_math_block_prefix("$$\n\\int_0^1 x^2\n$$\n").expect("block");
        assert_eq!(block.text, "\\int_0^1 x^2");
    }

    #[test]
    fn citation_with_and_without_locator() {
        let plain = match_citation_prefix("[@smith2020].").expect("cite");
        assert_eq!(plain.key, "smith2020");
        assert!(plain.locator.is_none());

        let loc = match_citation_prefix("[@smith2020, p. 42] x").expect("loc");
        assert_eq!(loc.key, "smith2020");
        assert_eq!(loc.locator.as_deref(), Some("p. 42"));

        // Note links must not match.
        assert!(match_citation_prefix("[1](note:abc)").is_none());
    }
}
