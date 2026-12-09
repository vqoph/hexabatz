//! Note citation label helpers.
//! Wire-format subset; TipTap visual wrappers stay in apps. Escape-aware find
//! matches web/iOS `findNoteLinks` (walk back from `](note:id)`).

use regex::Regex;
use std::sync::OnceLock;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NoteCitationStyle {
    Brackets,
    Parentheses,
}

fn note_link_tail_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\]\(note:([A-Za-z0-9_-]+)\)").unwrap())
}

fn unescape_label_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\\([\\`\[\]()])").unwrap())
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NoteLinkMatch {
    pub start: usize,
    pub end: usize,
    pub label: String,
    pub note_id: String,
}

/// True when `markdown[index]` is preceded by an odd number of backslashes.
pub fn is_markdown_escaped(markdown: &str, index: usize) -> bool {
    let bytes = markdown.as_bytes();
    let mut backslashes = 0usize;
    let mut i = index;
    while i > 0 && bytes[i - 1] == b'\\' {
        backslashes += 1;
        i -= 1;
    }
    backslashes % 2 == 1
}

/// From the `]` of `](note:id)`, walk left to the opening `[` of the link label.
pub fn find_note_link_label_start(markdown: &str, close_bracket_index: usize) -> Option<usize> {
    let bytes = markdown.as_bytes();
    let mut depth = 0isize;
    let mut i = close_bracket_index as isize;
    while i >= 0 {
        let idx = i as usize;
        let ch = bytes[idx];
        if ch == b']' || ch == b'[' {
            if !is_markdown_escaped(markdown, idx) {
                if ch == b']' {
                    depth += 1;
                } else {
                    depth -= 1;
                    if depth == 0 {
                        return Some(idx);
                    }
                }
            }
        }
        i -= 1;
    }
    None
}

/// Find all `[label](note:id)` links (escape-aware), left-to-right.
pub fn find_note_links(markdown: &str) -> Vec<NoteLinkMatch> {
    let mut matches = Vec::new();
    for caps in note_link_tail_re().captures_iter(markdown) {
        let full = caps.get(0).expect("full match");
        let note_id = caps.get(1).map(|m| m.as_str()).unwrap_or("").to_string();
        let close_idx = full.start();
        let end = full.end();
        let Some(open_idx) = find_note_link_label_start(markdown, close_idx) else {
            continue;
        };
        let label = markdown[open_idx + 1..close_idx].to_string();
        matches.push(NoteLinkMatch {
            start: open_idx,
            end,
            label,
            note_id,
        });
    }
    matches
}

pub fn unescape_note_link_label(label: &str) -> String {
    unescape_label_re().replace_all(label, "$1").into_owned()
}

pub fn strip_note_link_label_wrapper(label: &str) -> String {
    let mut trimmed = unescape_note_link_label(label);
    trimmed = trimmed.trim().to_string();
    while trimmed.len() >= 2 {
        let bytes = trimmed.as_bytes();
        let first = bytes[0];
        let last = bytes[bytes.len() - 1];
        let opens = first == b'[' || first == b'(';
        let closes = last == b']' || last == b')';
        if !(opens && closes) {
            break;
        }
        trimmed = trimmed[1..trimmed.len() - 1].trim().to_string();
    }
    trimmed
}

pub fn parse_note_link_label(label: &str) -> Option<u32> {
    let stripped = strip_note_link_label_wrapper(label);
    if stripped.is_empty() || !stripped.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let n: u32 = stripped.parse().ok()?;
    if n > 0 {
        Some(n)
    } else {
        None
    }
}

pub fn format_note_citation_display(n: u32, style: NoteCitationStyle) -> String {
    match style {
        NoteCitationStyle::Brackets => format!("[{n}]"),
        NoteCitationStyle::Parentheses => format!("({n})"),
    }
}

pub fn wire_note_link_label(n: u32) -> String {
    n.to_string()
}

/// Strip decorative wrappers from note link labels → bare digits (wire format).
pub fn normalize_note_link_labels(markdown: &str) -> String {
    let matches = find_note_links(markdown);
    if matches.is_empty() {
        return markdown.to_string();
    }
    let mut out = String::with_capacity(markdown.len());
    let mut last = 0usize;
    for m in &matches {
        out.push_str(&markdown[last..m.start]);
        if let Some(n) = parse_note_link_label(&m.label) {
            out.push_str(&format!(
                "[{}](note:{})",
                wire_note_link_label(n),
                m.note_id
            ));
        } else {
            out.push_str(&markdown[m.start..m.end]);
        }
        last = m.end;
    }
    out.push_str(&markdown[last..]);
    out
}

/// Line-local find used by `parse_note_links` (byte offsets within the line).
pub(crate) fn find_note_links_in_line(line: &str) -> Vec<(String, String, usize, usize)> {
    find_note_links(line)
        .into_iter()
        .map(|m| (m.note_id, m.label, m.start, m.end))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_strips_wrappers() {
        assert!(normalize_note_link_labels("See [(1)](note:note-a) here.")
            .contains("[1](note:note-a)"));
        assert_eq!(
            normalize_note_link_labels("See [[1]](note:note-a) here."),
            "See [1](note:note-a) here."
        );
    }

    #[test]
    fn normalize_strips_tiptap_escapes() {
        let tip_tap = r"See [\[1\]](note:note-a) here.";
        assert_eq!(
            normalize_note_link_labels(tip_tap),
            "See [1](note:note-a) here."
        );
        assert!(!normalize_note_link_labels(tip_tap).contains(r"\["));
    }

    #[test]
    fn parse_label_bare_and_wrapped() {
        assert_eq!(parse_note_link_label("1"), Some(1));
        assert_eq!(parse_note_link_label("[1]"), Some(1));
        assert_eq!(parse_note_link_label("(2)"), Some(2));
        assert_eq!(parse_note_link_label("1a"), None);
    }
}
