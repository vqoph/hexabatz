//! Visible text index: strip markdown syntax and map visible UTF-16 → source.

use crate::edit_window::{utf16_len, Utf16Range};
use crate::markdown_subset::{
    chapter_line_re, heading_line_re, is_dialogue_line, link_re, list_bullet_re, list_numbered_re,
    match_citation_prefix, match_code_inline_prefix, match_italic_star_prefix,
    match_italic_underscore_prefix, match_math_inline_prefix, match_paired_marker_prefix,
    match_smallcaps_prefix, match_strikethrough_prefix, match_subscript_prefix,
    match_superscript_prefix, match_underline_span_prefix, normalize_newlines, note_link_re,
    quote_re,
};

#[derive(Debug, Clone)]
pub(super) struct VisibleTextIndex {
    pub(super) text: String,
    pub(super) map: Vec<u32>,
}

impl VisibleTextIndex {
    fn push_char(&mut self, ch: char, markdown_utf16: usize) {
        let units = ch.len_utf16();
        for unit in 0..units {
            self.map.push((markdown_utf16 + unit) as u32);
        }
        self.text.push(ch);
    }

    fn push_str_at(&mut self, visible: &str, markdown_start_utf16: usize) {
        let mut offset = markdown_start_utf16;
        for ch in visible.chars() {
            self.push_char(ch, offset);
            offset += ch.len_utf16();
        }
    }

    fn push_block_separator(&mut self) {
        if self.text.is_empty() {
            return;
        }
        if self.text.ends_with("\n\n") {
            return;
        }
        if !self.text.ends_with('\n') {
            let anchor = self.map.last().copied().unwrap_or(0);
            self.text.push('\n');
            self.map.push(anchor);
        }
        let anchor = self.map.last().copied().unwrap_or(0);
        self.text.push('\n');
        self.map.push(anchor);
    }
}

fn block_has_visible_content(content: &str) -> bool {
    // Avoid `parse_inline_spans` here: it rebuilds the remainder string on every
    // character and is O(n²) on large paragraphs. Whitespace is enough for find.
    content.chars().any(|c| !c.is_whitespace())
}

fn last_char_is_alnum(s: &str) -> bool {
    s.chars()
        .last()
        .map(|c| c.is_ascii_alphanumeric())
        .unwrap_or(false)
}

/// Walk inline markdown and append visible characters with markdown UTF-16 mapping.
///
/// Maintains a running UTF-16 cursor and only runs link regexes at `[` so indexing
/// stays linear (the previous per-char `utf16_len(prefix)` + `captures(rest)` was O(n²)).
fn index_inline_markdown(
    index: &mut VisibleTextIndex,
    inline_md: &str,
    inline_start_utf16: usize,
) {
    let mut byte_i = 0usize;
    let mut utf16_i = inline_start_utf16;
    let mut prev_was_alnum = false;

    while byte_i < inline_md.len() {
        let rest = &inline_md[byte_i..];

        // Only attempt link regexes when a link could start here — otherwise
        // `captures(rest)` rescans the entire remainder on every character.
        if rest.as_bytes().first() == Some(&b'[') {
            if let Some(cite) = match_citation_prefix(rest) {
                // Visible cite key (locator omitted from find text).
                index.push_str_at(&cite.key, utf16_i + 2); // after [@
                utf16_i += utf16_len(&cite.raw);
                byte_i += cite.raw.len();
                prev_was_alnum = last_char_is_alnum(&cite.key);
                continue;
            }
            if let Some(caps) = note_link_re().captures(rest) {
                let m = caps.get(0).unwrap();
                if m.start() == 0 {
                    let label = caps.get(1).map(|c| c.as_str()).unwrap_or("");
                    index.push_str_at(label, utf16_i + 1); // after [
                    utf16_i += utf16_len(m.as_str());
                    byte_i += m.end();
                    prev_was_alnum = last_char_is_alnum(label);
                    continue;
                }
            }
            if let Some(span) = match_smallcaps_prefix(rest).or_else(|| match_underline_span_prefix(rest))
            {
                let inner_start = utf16_i + 1; // after [
                index.push_str_at(&span.text, inner_start);
                utf16_i += utf16_len(&span.raw);
                byte_i += span.raw.len();
                prev_was_alnum = last_char_is_alnum(&span.text);
                continue;
            }
            if let Some(caps) = link_re().captures(rest) {
                let m = caps.get(0).unwrap();
                if m.start() == 0 {
                    let label = caps.get(1).map(|c| c.as_str()).unwrap_or("");
                    index.push_str_at(label, utf16_i + 1);
                    utf16_i += utf16_len(m.as_str());
                    byte_i += m.end();
                    prev_was_alnum = last_char_is_alnum(label);
                    continue;
                }
            }
        }

        // Pandoc pack: ~~strike~~ before ~sub~; then ^sup^ and $math$.
        if let Some(m) = match_strikethrough_prefix(rest)
            .or_else(|| match_subscript_prefix(rest))
            .or_else(|| match_superscript_prefix(rest))
        {
            let delim_units = if m.raw.starts_with("~~") {
                2
            } else {
                1
            };
            index.push_str_at(&m.text, utf16_i + delim_units);
            utf16_i += utf16_len(&m.raw);
            byte_i += m.raw.len();
            prev_was_alnum = last_char_is_alnum(&m.text);
            continue;
        }
        if let Some(m) = match_math_inline_prefix(rest) {
            index.push_str_at(&m.text, utf16_i + 1);
            utf16_i += utf16_len(&m.raw);
            byte_i += m.raw.len();
            prev_was_alnum = last_char_is_alnum(&m.text);
            continue;
        }

        if let Some(code) = match_code_inline_prefix(rest) {
            let inner_start = utf16_i + 1;
            index.push_str_at(&code.inner, inner_start);
            utf16_i += utf16_len(&code.raw);
            byte_i += code.raw.len();
            prev_was_alnum = last_char_is_alnum(&code.inner);
            continue;
        }

        if let Some(em) = match_paired_marker_prefix(rest)
            .or_else(|| match_italic_star_prefix(rest))
            .or_else(|| match_italic_underscore_prefix(rest, prev_was_alnum))
        {
            let open_byte = em
                .raw
                .find(&em.inner)
                .expect("emphasis inner must sit inside raw delimiter");
            let inner_start = utf16_i + utf16_len(&em.raw[..open_byte]);
            index.push_str_at(&em.inner, inner_start);
            utf16_i += utf16_len(&em.raw);
            byte_i += em.raw.len();
            prev_was_alnum = last_char_is_alnum(&em.inner);
            continue;
        }

        let ch = inline_md[byte_i..].chars().next().unwrap();
        index.push_char(ch, utf16_i);
        utf16_i += ch.len_utf16();
        byte_i += ch.len_utf8();
        prev_was_alnum = ch.is_ascii_alphanumeric();
    }
}

fn append_block_spans(index: &mut VisibleTextIndex, raw: &str, block_start_utf16: usize) {
    if !block_has_visible_content(raw) {
        return;
    }
    let trimmed = raw.trim_end();
    let mut cursor = block_start_utf16;
    for (line_idx, line) in trimmed.split('\n').enumerate() {
        if line_idx > 0 {
            // Soft wrap `\n` exists in the markdown at `cursor`. Map to that
            // code unit — not the previous character. Anchoring to the prior
            // char made collapsed-whitespace matches emit duplicated/skipped
            // UTF-16 segments (e.g. "Tarte auxxfraise" instead of spanning the
            // real newline).
            index.push_char('\n', cursor);
            cursor += 1;
        }
        index_inline_markdown(index, line, cursor);
        cursor += utf16_len(line);
    }
}

fn append_line_spans(index: &mut VisibleTextIndex, content: &str, content_start_utf16: usize) {
    if !block_has_visible_content(content) {
        return;
    }
    index_inline_markdown(index, content, content_start_utf16);
}

pub(super) fn build_visible_text_index(markdown: &str) -> VisibleTextIndex {
    let source = normalize_newlines(markdown);
    let mut index = VisibleTextIndex {
        text: String::new(),
        map: Vec::new(),
    };
    let mut byte_offset = 0usize;
    let mut utf16_offset = 0usize;
    let mut had_block = false;

    while byte_offset < source.len() {
        let rest = &source[byte_offset..];
        let line_end_rel = rest.find('\n').unwrap_or(rest.len());
        let line = &rest[..line_end_rel];
        let line_start_utf16 = utf16_offset;
        let line_utf16 = utf16_len(line);
        let mut next_byte = byte_offset + line_end_rel;
        let mut next_utf16 = utf16_offset + line_utf16;
        if next_byte < source.len() && source.as_bytes()[next_byte] == b'\n' {
            next_byte += 1;
            next_utf16 += 1;
        }

        if line.trim().is_empty() {
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        let mut push_block = |content: &str, content_start: usize| {
            if content.trim().is_empty() {
                return;
            }
            if had_block {
                index.push_block_separator();
            }
            append_line_spans(&mut index, content, content_start);
            had_block = true;
        };

        let trimmed_line = line.trim();

        if let Some(caps) = chapter_line_re().captures(trimmed_line) {
            let title = caps.get(1).map(|m| m.as_str()).unwrap_or("");
            let title_byte = line.find(title).unwrap_or(0);
            let title_start = line_start_utf16 + utf16_len(&line[..title_byte]);
            if had_block {
                index.push_block_separator();
            }
            index_inline_markdown(&mut index, title, title_start);
            had_block = true;
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        if let Some(caps) = heading_line_re().captures(line) {
            let title = caps.get(2).map(|m| m.as_str()).unwrap_or("");
            let title_start = line_start_utf16 + utf16_len(&line[..caps.get(2).unwrap().start()]);
            if had_block {
                index.push_block_separator();
            }
            index_inline_markdown(&mut index, title, title_start);
            had_block = true;
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        if list_bullet_re().is_match(line) {
            let body = list_bullet_re().replace(line, "").into_owned();
            let body_start = line_start_utf16 + (line_utf16 - utf16_len(&body));
            push_block(&body, body_start);
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        if list_numbered_re().is_match(line) {
            let body = list_numbered_re().replace(line, "").into_owned();
            let body_start = line_start_utf16 + (line_utf16 - utf16_len(&body));
            push_block(&body, body_start);
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        if quote_re().is_match(line) {
            let body = quote_re().replace(line, "").into_owned();
            let body_start = line_start_utf16 + (line_utf16 - utf16_len(&body));
            push_block(&body, body_start);
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        if is_dialogue_line(line) {
            let trimmed = line.trim_start();
            let trim_start = line_start_utf16 + (line_utf16 - utf16_len(trimmed));
            push_block(trimmed, trim_start);
            byte_offset = next_byte;
            utf16_offset = next_utf16;
            continue;
        }

        let mut raw = line.to_string();
        let mut look = next_byte;
        let mut look_utf16 = next_utf16;
        while look < source.len() {
            let look_rest = &source[look..];
            let end_rel = look_rest.find('\n').unwrap_or(look_rest.len());
            let next = &look_rest[..end_rel];
            if next.trim().is_empty() {
                break;
            }
            if chapter_line_re().is_match(next.trim())
                || heading_line_re().is_match(next)
                || list_bullet_re().is_match(next)
                || list_numbered_re().is_match(next)
                || quote_re().is_match(next)
                || is_dialogue_line(next)
            {
                break;
            }
            raw.push('\n');
            raw.push_str(next);
            look += end_rel;
            look_utf16 += utf16_len(next);
            if look < source.len() && source.as_bytes()[look] == b'\n' {
                look += 1;
                look_utf16 += 1;
            }
        }
        while look < source.len() && source.as_bytes()[look] == b'\n' {
            look += 1;
            look_utf16 += 1;
        }
        if had_block {
            index.push_block_separator();
        }
        append_block_spans(&mut index, &raw, line_start_utf16);
        had_block = true;
        byte_offset = look;
        utf16_offset = look_utf16;
    }

    index
}

pub(super) fn visible_range_to_segments(index: &VisibleTextIndex, start: usize, end: usize) -> Vec<Utf16Range> {
    if start >= end || start >= index.map.len() {
        return Vec::new();
    }
    let end = end.min(index.map.len());
    let mut segments: Vec<Utf16Range> = Vec::new();
    let mut run_start = index.map[start] as usize;
    let mut run_end = run_start + 1;

    for i in start + 1..end {
        let pos = index.map[i] as usize;
        if pos == run_end {
            run_end = pos + 1;
        } else {
            segments.push(Utf16Range {
                location: run_start,
                length: run_end.saturating_sub(run_start),
            });
            run_start = pos;
            run_end = pos + 1;
        }
    }
    segments.push(Utf16Range {
        location: run_start,
        length: run_end.saturating_sub(run_start),
    });
    segments
}
