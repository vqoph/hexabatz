//! Markdown → measure blocks (display text + source positions).

use crate::edit_window::utf16_len;
use crate::markdown_subset::{
    canonicalize_dialogue_prefix, chapter_line_re, heading_line_re, link_re, list_bullet_re,
    list_numbered_re, match_code_fence_line, normalize_newlines, quote_re, strip_inline_markers,
};
use regex::Regex;
use std::sync::OnceLock;

fn multi_nl_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\n+").unwrap())
}

fn multi_space_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\s+").unwrap())
}

#[derive(Debug, Clone)]
pub(crate) enum BlockKind {
    Paragraph,
    Heading,
    Chapter,
    Code,
}

#[derive(Debug, Clone)]
pub(crate) struct ParsedBlock {
    pub kind: BlockKind,
    /// UTF-16 offset of the first character of this block in markdown.
    pub pos: usize,
    pub raw: String,
    pub display: String,
    pub heading_level: Option<u8>,
    pub indent: bool,
}

pub(crate) fn display_for_paragraph(raw: &str) -> String {
    let mut text = multi_nl_re().replace_all(raw, " ").into_owned();
    text = link_re().replace_all(&text, "$1").into_owned();
    text = strip_inline_markers(&text);
    text = canonicalize_dialogue_prefix(&text);
    text = list_bullet_re().replace(&text, "").into_owned();
    text = list_numbered_re().replace(&text, "").into_owned();
    text = quote_re().replace(&text, "").into_owned();
    multi_space_re()
        .replace_all(text.trim(), " ")
        .into_owned()
}

/// Visible text for a fenced code block (markers stripped; lines preserved).
pub(crate) fn display_for_code_block(raw: &str) -> String {
    let mut lines: Vec<&str> = Vec::new();
    let mut in_body = false;
    for line in raw.lines() {
        if let Some(fence) = match_code_fence_line(line) {
            if in_body {
                // Closer must be bare ```; ```lang inside the body stays content.
                if fence.closing {
                    break;
                }
                lines.push(line);
                continue;
            }
            in_body = true;
            continue;
        }
        if in_body {
            lines.push(line);
        }
    }
    lines.join("\n")
}

/// Paragraph display text exposed for grammar conformance tests.
pub fn paragraph_measure_display(raw: &str) -> String {
    display_for_paragraph(raw)
}

pub(crate) fn parse_blocks(markdown: &str) -> Vec<ParsedBlock> {
    let source = normalize_newlines(markdown);
    let mut blocks: Vec<ParsedBlock> = Vec::new();
    let mut byte_offset = 0usize;
    let mut is_first_content = true;
    let mut previous_was_heading = false;

    let push_paragraph = |blocks: &mut Vec<ParsedBlock>,
                          pos: usize,
                          raw: String,
                          is_first_content: &mut bool,
                          previous_was_heading: &mut bool| {
        let trimmed = raw.trim_end().to_string();
        if trimmed.is_empty() {
            return;
        }
        let indent = !*is_first_content && !*previous_was_heading;
        blocks.push(ParsedBlock {
            kind: BlockKind::Paragraph,
            pos,
            display: display_for_paragraph(&trimmed),
            raw: trimmed,
            heading_level: None,
            indent,
        });
        *is_first_content = false;
        *previous_was_heading = false;
    };

    while byte_offset < source.len() {
        let rest = &source[byte_offset..];
        let line_end_rel = rest.find('\n').unwrap_or(rest.len());
        let line = &rest[..line_end_rel];
        let line_pos = utf16_len(&source[..byte_offset]);
        let mut next_byte = byte_offset + line_end_rel;
        if next_byte < source.len() && source.as_bytes()[next_byte] == b'\n' {
            next_byte += 1;
        }

        if line.trim().is_empty() {
            byte_offset = next_byte;
            continue;
        }

        let trimmed_line = line.trim();
        if let Some(caps) = chapter_line_re().captures(trimmed_line) {
            let title = caps.get(1).map(|m| m.as_str()).unwrap_or("").to_string();
            blocks.push(ParsedBlock {
                kind: BlockKind::Chapter,
                pos: line_pos,
                raw: line.to_string(),
                display: title,
                heading_level: None,
                indent: false,
            });
            is_first_content = false;
            previous_was_heading = false;
            byte_offset = next_byte;
            continue;
        }

        if let Some(caps) = heading_line_re().captures(line) {
            let level = caps
                .get(1)
                .map(|m| m.as_str().len() as u8)
                .unwrap_or(1)
                .clamp(1, 3);
            let title = caps
                .get(2)
                .map(|m| m.as_str().trim().to_string())
                .unwrap_or_default();
            blocks.push(ParsedBlock {
                kind: BlockKind::Heading,
                pos: line_pos,
                raw: line.to_string(),
                display: title,
                heading_level: Some(level),
                indent: false,
            });
            is_first_content = false;
            previous_was_heading = true;
            byte_offset = next_byte;
            continue;
        }

        // Any fence line opens a code block (bare ``` or ```lang). Closer must be
        // bare ``` (`FenceLineMatch.closing`); ```lang inside a fence stays content.
        if match_code_fence_line(line).is_some() {
            let mut raw = line.to_string();
            let mut look = next_byte;
            let mut closed = false;
            while look < source.len() {
                let look_rest = &source[look..];
                let end_rel = look_rest.find('\n').unwrap_or(look_rest.len());
                let next_line = &look_rest[..end_rel];
                if let Some(close_fence) = match_code_fence_line(next_line) {
                    if close_fence.closing {
                        raw.push('\n');
                        raw.push_str(next_line);
                        look += end_rel;
                        if look < source.len() && source.as_bytes()[look] == b'\n' {
                            look += 1;
                        }
                        closed = true;
                        break;
                    }
                }
                raw.push('\n');
                raw.push_str(next_line);
                look += end_rel;
                if look < source.len() && source.as_bytes()[look] == b'\n' {
                    look += 1;
                }
            }
            blocks.push(ParsedBlock {
                kind: BlockKind::Code,
                pos: line_pos,
                raw: raw.clone(),
                display: display_for_code_block(&raw),
                heading_level: None,
                indent: false,
            });
            is_first_content = false;
            previous_was_heading = false;
            byte_offset = if closed { look } else { source.len() };
            continue;
        }

        // Soft-wrapped paragraph until blank / special block.
        let mut raw = line.to_string();
        let mut look = next_byte;
        while look < source.len() {
            let look_rest = &source[look..];
            let end_rel = look_rest.find('\n').unwrap_or(look_rest.len());
            let next = &look_rest[..end_rel];
            if next.trim().is_empty() {
                break;
            }
            if chapter_line_re().is_match(next.trim())
                || heading_line_re().is_match(next)
                || match_code_fence_line(next).is_some()
            {
                break;
            }
            raw.push('\n');
            raw.push_str(next);
            look += end_rel;
            if look < source.len() && source.as_bytes()[look] == b'\n' {
                look += 1;
            }
        }
        while look < source.len() && source.as_bytes()[look] == b'\n' {
            look += 1;
        }
        push_paragraph(
            &mut blocks,
            line_pos,
            raw,
            &mut is_first_content,
            &mut previous_was_heading,
        );
        byte_offset = look;
    }

    blocks
}
