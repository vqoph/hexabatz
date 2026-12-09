//! Shared editor markdown subset primitives (patterns + light helpers).
//!
//! Canonical contract: `docs/editor/markdown-subset.md`.
//! Emphasis and inline-code delimiter rules live in [`inline_delims`] (prefix matchers +
//! [`strip_inline_markers`]); consumers (find, measure, plain_preview, [`inline_spans`]) must
//! stay aligned — see `packages/core/tests/inline_grammar_conformance.rs`.
//! Block-level patterns (headings, lists, dialogue, fences) stay in this module.

pub mod inline_delims;
pub mod inline_spans;
pub mod pandoc;

pub use inline_delims::{
    inline_code_display_utf16_ranges, match_code_fence_line, match_code_inline_prefix,
    match_code_inline_prefix_json, match_italic_star_prefix, match_italic_star_prefix_json,
    match_italic_underscore_prefix, match_italic_underscore_prefix_json,
    match_paired_marker_prefix, match_paired_marker_prefix_json, strip_inline_emphasis_markers,
    strip_inline_markers, CodeInlineMatch, EmphasisMatch, FenceLineMatch,
};

pub use inline_spans::{parse_inline_spans, parse_inline_spans_json, TextSpan};
pub use pandoc::{
    emit_citation, emit_math_block, emit_math_inline, emit_smallcaps, emit_strikethrough,
    emit_subscript, emit_superscript, emit_underline_span, match_citation_prefix,
    match_citation_prefix_json, match_math_block_prefix, match_math_block_prefix_json,
    match_math_inline_prefix, match_math_inline_prefix_json, match_smallcaps_prefix,
    match_smallcaps_prefix_json, match_strikethrough_prefix, match_strikethrough_prefix_json,
    match_subscript_prefix, match_subscript_prefix_json, match_superscript_prefix,
    match_superscript_prefix_json, match_underline_span_prefix, match_underline_span_prefix_json,
    pandoc_inline_start, PandocCitationMatch, PandocDelimitedMatch,
};

use regex::Regex;
use std::sync::OnceLock;

/// Normalize `\r\n` / `\r` to `\n`.
pub fn normalize_newlines(markdown: &str) -> String {
    markdown.replace("\r\n", "\n").replace('\r', "\n")
}

/// Whole-line chapter HTML comment marker.
pub fn chapter_line_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r#"^<!--\s*section:\s*chapter\s+title="([^"]*)"\s*-->\s*$"#).unwrap()
    })
}

/// ATX heading H1–H3 (V1 subset).
pub fn heading_line_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^(#{1,3})\s+(\S.*)$").unwrap())
}

pub fn list_bullet_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^[-*+]\s+").unwrap())
}

pub fn list_numbered_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^\d+\.\s+").unwrap())
}

pub fn quote_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^>\s?").unwrap())
}

/// Note link `[label](note:id)` — capture 1 = label, capture 2 = id.
pub fn note_link_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\[([^\]]+)\]\(note:([^)]*)\)").unwrap())
}

pub fn link_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\[([^\]]+)\]\([^)]*\)").unwrap())
}

/// True if the line starts with `—` or `---` (not `----`), after trimming.
pub fn is_dialogue_line(line: &str) -> bool {
    let trimmed = line.trim_start();
    trimmed.starts_with('\u{2014}')
        || (trimmed.starts_with("---") && !trimmed.starts_with("----"))
}

/// `---` at column 0 → `—`. No trim; indented/`----`/`—` left unchanged.
pub fn canonicalize_dialogue_prefix(text: &str) -> String {
    if !text.starts_with("---") || text.starts_with("----") {
        return text.to_string();
    }
    let rest = text[3..].trim_start_matches([' ', '\t']);
    if rest.is_empty() {
        "\u{2014}".to_string()
    } else {
        format!("\u{2014} {rest}")
    }
}

/// Drop leading `—` / `---` (after trim) for plain-text extraction.
pub fn strip_dialogue_prefix(text: &str) -> String {
    let trimmed = text.trim_start();
    if trimmed.starts_with('\u{2014}') {
        return trimmed
            .trim_start_matches('\u{2014}')
            .trim_start()
            .to_string();
    }
    if trimmed.starts_with("---") && !trimmed.starts_with("----") {
        return trimmed[3..].trim_start().to_string();
    }
    text.to_string()
}

/// Split mid-string dialogue turns merged into one prose line
/// (`End. — Dial1 — Dial2`). Requires whitespace before the marker so
/// mid-word em dashes stay prose. Port of API `splitLineOnDialogueTurns`.
pub fn split_dialogue_turns(line: &str) -> Vec<String> {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }

    let chars: Vec<char> = trimmed.chars().collect();
    let mut starts: Vec<usize> = vec![0];
    let mut i = 0usize;
    while i < chars.len() {
        if chars[i].is_whitespace() {
            let after = i + 1;
            if after < chars.len() {
                if chars[after] == '\u{2014}' {
                    starts.push(after);
                    i = after + 1;
                    continue;
                }
                if chars[after] == '-' {
                    let rest: String = chars[after..].iter().collect();
                    if rest.starts_with("---") && !rest.starts_with("----") {
                        starts.push(after);
                        i = after + 3;
                        continue;
                    }
                }
            }
        }
        i += 1;
    }

    let mut parts = Vec::new();
    for (idx, &start) in starts.iter().enumerate() {
        let end = starts.get(idx + 1).copied().unwrap_or(chars.len());
        let part: String = chars[start..end].iter().collect::<String>();
        let part = part.trim();
        if !part.is_empty() {
            parts.push(part.to_string());
        }
    }
    parts
}

/// JSON array of dialogue-turn segments (`split_dialogue_turns`).
pub fn split_dialogue_turns_json(line: &str) -> String {
    serde_json::to_string(&split_dialogue_turns(line)).unwrap_or_else(|_| "[]".into())
}

/// Classification of a single markdown line (editor subset).
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum MarkdownLineClass {
    #[serde(rename = "empty")]
    Empty,
    #[serde(rename = "chapterMarker")]
    ChapterMarker { title: String },
    #[serde(rename = "heading")]
    Heading { level: u8, content: String },
    #[serde(rename = "listItem")]
    ListItem { ordered: bool, content: String },
    #[serde(rename = "blockquote")]
    Blockquote { content: String },
    #[serde(rename = "dialogue")]
    Dialogue { content: String },
    #[serde(rename = "paragraph")]
    Paragraph { content: String },
}

/// Classify a line using shared subset regexes (heading / list / quote / dialogue).
pub fn classify_markdown_line(line: &str) -> MarkdownLineClass {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return MarkdownLineClass::Empty;
    }

    if let Some(caps) = chapter_line_re().captures(trimmed) {
        return MarkdownLineClass::ChapterMarker {
            title: caps
                .get(1)
                .map(|m| m.as_str().to_string())
                .unwrap_or_default(),
        };
    }

    if let Some(caps) = heading_line_re().captures(line) {
        let level = caps
            .get(1)
            .map(|m| m.as_str().len() as u8)
            .unwrap_or(1)
            .clamp(1, 3);
        let content = caps
            .get(2)
            .map(|m| m.as_str().to_string())
            .unwrap_or_default();
        return MarkdownLineClass::Heading { level, content };
    }

    if list_bullet_re().is_match(line) {
        return MarkdownLineClass::ListItem {
            ordered: false,
            content: list_bullet_re().replace(line, "").into_owned(),
        };
    }

    if list_numbered_re().is_match(line) {
        return MarkdownLineClass::ListItem {
            ordered: true,
            content: list_numbered_re().replace(line, "").into_owned(),
        };
    }

    if quote_re().is_match(line) {
        return MarkdownLineClass::Blockquote {
            content: quote_re().replace(line, "").into_owned(),
        };
    }

    if is_dialogue_line(line) {
        return MarkdownLineClass::Dialogue {
            content: strip_dialogue_prefix(line),
        };
    }

    MarkdownLineClass::Paragraph {
        content: line.to_string(),
    }
}

pub fn classify_markdown_line_json(line: &str) -> String {
    serde_json::to_string(&classify_markdown_line(line)).unwrap_or_else(|_| {
        r#"{"kind":"paragraph","content":""}"#.into()
    })
}

/// Strip ATX heading markers (H1–H3); returns original when not a heading.
pub fn strip_heading_prefix(line: &str) -> String {
    if let Some(caps) = heading_line_re().captures(line) {
        caps.get(2)
            .map(|m| m.as_str().to_string())
            .unwrap_or_default()
    } else {
        line.to_string()
    }
}

/// Strip unordered list marker (`-` / `*` / `+`); returns original when unmatched.
pub fn strip_list_bullet_prefix(line: &str) -> String {
    if list_bullet_re().is_match(line) {
        list_bullet_re().replace(line, "").into_owned()
    } else {
        line.to_string()
    }
}

/// Strip ordered list marker (`1.`); returns original when unmatched.
pub fn strip_list_ordered_prefix(line: &str) -> String {
    if list_numbered_re().is_match(line) {
        list_numbered_re().replace(line, "").into_owned()
    } else {
        line.to_string()
    }
}

/// Strip blockquote `>` prefix; returns original when unmatched.
pub fn strip_blockquote_prefix(line: &str) -> String {
    if quote_re().is_match(line) {
        quote_re().replace(line, "").into_owned()
    } else {
        line.to_string()
    }
}

#[cfg(test)]
mod tests;
