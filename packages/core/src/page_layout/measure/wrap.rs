//! Greedy line wrap for measured display text.

use crate::edit_window::{byte_offset_for_utf16, utf16_len};
use crate::page_layout::measure::metrics::TextMeasurer;
use regex::Regex;
use std::sync::OnceLock;

fn token_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\S+|\s+").unwrap())
}

#[derive(Debug, Clone)]
pub(crate) struct WrappedLine {
    pub pos: usize,
    pub text: String,
}

fn utf16_index_of(haystack: &str, needle: &str, from_utf16: usize) -> Option<usize> {
    if needle.is_empty() {
        return Some(from_utf16);
    }
    let from_byte = byte_offset_for_utf16(haystack, from_utf16);
    let slice = &haystack[from_byte..];
    slice.find(needle).map(|rel| from_utf16 + utf16_len(&slice[..rel]))
}

fn segment_width(
    text: &str,
    display_start_utf16: usize,
    body_size_px: f64,
    code_size_px: f64,
    body_measurer: &dyn TextMeasurer,
    code_measurer: &dyn TextMeasurer,
    code_ranges: &[(usize, usize)],
) -> f64 {
    if code_ranges.is_empty() {
        return body_measurer.width_of(text, body_size_px);
    }
    let mut width = 0.0_f64;
    let mut offset = display_start_utf16;
  let mut buf = [0u8; 4];
    for ch in text.chars() {
        let key = ch.encode_utf8(&mut buf);
        let units = ch.len_utf16();
        let in_code = code_ranges
            .iter()
            .any(|(start, end)| offset >= *start && offset + units <= *end);
        let size = if in_code { code_size_px } else { body_size_px };
        let measurer = if in_code {
            code_measurer
        } else {
            body_measurer
        };
        width += measurer.width_of(key, size);
        offset += units;
    }
    width
}

pub(crate) fn wrap_lines(
    raw: &str,
    raw_pos: usize,
    display: &str,
    content_width_px: f64,
    font_size_px: f64,
    indent: bool,
    body_measurer: &dyn TextMeasurer,
    code_measurer: &dyn TextMeasurer,
    code_size_px: f64,
    code_ranges: &[(usize, usize)],
) -> Vec<WrappedLine> {
    let indent_px = if indent { font_size_px * 1.5 } else { 0.0 };
    let text = if display.is_empty() { " " } else { display };
    let use_direct_map = display == raw;

    let mut words: Vec<(String, usize)> = Vec::new();
    for m in token_re().find_iter(text) {
        words.push((m.as_str().to_string(), utf16_len(&text[..m.start()])));
    }
    if words.is_empty() {
        return vec![WrappedLine {
            pos: raw_pos,
            text: String::new(),
        }];
    }

    let mut lines: Vec<WrappedLine> = Vec::new();
    let mut line_text = String::new();
    let mut line_display_start = 0usize;
    let mut line_width = 0.0_f64;
    let mut is_first_line = true;

    let max_width = |is_first: bool| -> f64 {
        (content_width_px - if is_first { indent_px } else { 0.0 }).max(1.0)
    };

    let flush = |lines: &mut Vec<WrappedLine>,
                 line_text: &mut String,
                 line_width: &mut f64,
                 is_first_line: &mut bool,
                 line_display_start: usize| {
        let pos = if use_direct_map {
            raw_pos + line_display_start
        } else {
            raw_pos
        };
        lines.push(WrappedLine {
            pos,
            text: line_text.clone(),
        });
        line_text.clear();
        *line_width = 0.0;
        *is_first_line = false;
    };

    for (word_text, display_start) in &words {
        let is_ws = word_text.chars().all(|c| c.is_whitespace());
        if is_ws {
            if line_text.is_empty() {
                continue;
            }
            let w = segment_width(
                word_text,
                *display_start,
                font_size_px,
                code_size_px,
                body_measurer,
                code_measurer,
                code_ranges,
            );
            if line_width + w > max_width(is_first_line) && !line_text.is_empty() {
                flush(
                    &mut lines,
                    &mut line_text,
                    &mut line_width,
                    &mut is_first_line,
                    line_display_start,
                );
                continue;
            }
            if line_text.is_empty() {
                line_display_start = *display_start;
            }
            line_text.push_str(word_text);
            line_width += w;
            continue;
        }

        let w = segment_width(
            word_text,
            *display_start,
            font_size_px,
            code_size_px,
            body_measurer,
            code_measurer,
            code_ranges,
        );
        if line_text.is_empty() {
            line_display_start = *display_start;
            line_text = word_text.clone();
            line_width = w;
            if w > max_width(is_first_line) {
                flush(
                    &mut lines,
                    &mut line_text,
                    &mut line_width,
                    &mut is_first_line,
                    line_display_start,
                );
            }
            continue;
        }

        if line_width + w > max_width(is_first_line) {
            flush(
                &mut lines,
                &mut line_text,
                &mut line_width,
                &mut is_first_line,
                line_display_start,
            );
            line_display_start = *display_start;
            line_text = word_text.clone();
            line_width = w;
            if w > max_width(is_first_line) {
                flush(
                    &mut lines,
                    &mut line_text,
                    &mut line_width,
                    &mut is_first_line,
                    line_display_start,
                );
            }
            continue;
        }

        line_text.push_str(word_text);
        line_width += w;
    }

    if !line_text.is_empty() || lines.is_empty() {
        flush(
            &mut lines,
            &mut line_text,
            &mut line_width,
            &mut is_first_line,
            line_display_start,
        );
    }

    if !use_direct_map && !lines.is_empty() {
        let mut search_from = 0usize;
        for i in 0..lines.len() {
            let needle = lines[i].text.trim().to_string();
            if needle.is_empty() {
                lines[i].pos = raw_pos;
                continue;
            }
            if let Some(found) = utf16_index_of(raw, &needle, search_from) {
                lines[i].pos = raw_pos + found;
                search_from = found + utf16_len(&needle).max(1);
            } else if i == 0 {
                lines[i].pos = raw_pos;
            } else {
                lines[i].pos = lines[i - 1].pos;
            }
        }
    }

    lines
}

/// `pre-wrap` style wrap for fenced code blocks (preserve explicit newlines).
pub(crate) fn wrap_code_block_lines(
    raw: &str,
    raw_pos: usize,
    display: &str,
    content_width_px: f64,
    font_size_px: f64,
    measurer: &dyn TextMeasurer,
) -> Vec<WrappedLine> {
    let mut lines: Vec<WrappedLine> = Vec::new();
    let mut display_offset_utf16 = 0usize;
    for (line_idx, line) in display.split('\n').enumerate() {
        let line_display = if line.is_empty() { " " } else { line };
        let wrapped = wrap_lines(
            raw,
            raw_pos,
            line_display,
            content_width_px,
            font_size_px,
            false,
            measurer,
            measurer,
            font_size_px,
            &[],
        );
        for mut w in wrapped {
            w.pos = raw_pos + display_offset_utf16;
            lines.push(w);
        }
        display_offset_utf16 += utf16_len(line);
        if line_idx + 1 < display.lines().count() {
            display_offset_utf16 += 1;
        }
    }
    if lines.is_empty() {
        lines.push(WrappedLine {
            pos: raw_pos,
            text: String::new(),
        });
    }
    lines
}
