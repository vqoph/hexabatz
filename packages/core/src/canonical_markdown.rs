//! Canonical markdown subset normalize + wire emitters.
//! Port of iOS `CanonicalMarkdown` / shared subset contract (`docs/editor/markdown-subset.md`).

use crate::markdown_subset::{canonicalize_dialogue_prefix, normalize_newlines};
use regex::Regex;
use std::sync::OnceLock;

fn bold_underscore_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"__([^_\n]+?)__").unwrap())
}

/// Lone `_italic_` → `*italic*` (no lookaround; `regex` crate limitation).
fn italic_underscore_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?P<pre>^|[^*_])_(?P<body>[^_\n]+?)_(?P<post>$|[^*_])").unwrap()
    })
}

/// Light cleanup toward the shared subset contract.
pub fn normalize_canonical_markdown(markdown: &str) -> String {
    let mut text = normalize_newlines(markdown);

    // Prefer **bold** over __bold__ and *italic* over _italic_.
    text = bold_underscore_re()
        .replace_all(&text, "**$1**")
        .into_owned();
    text = italic_underscore_re()
        .replace_all(&text, "$pre*$body*$post")
        .into_owned();

    // Unordered list markers: * / + → - ; ASCII --- dialogue → em dash.
    text = map_lines(&text, |line| {
        if let Some(rest) = line.strip_prefix("* ") {
            return format!("- {rest}");
        }
        if let Some(rest) = line.strip_prefix("+ ") {
            return format!("- {rest}");
        }
        canonicalize_dialogue_prefix(line)
    });

    // Strip trailing spaces on blank-ish lines; collapse 3+ newlines to 2.
    text = map_lines(&text, |line| {
        if line.trim().is_empty() {
            String::new()
        } else {
            line.to_string()
        }
    });
    while text.contains("\n\n\n") {
        text = text.replace("\n\n\n", "\n\n");
    }

    let trimmed = text.trim_matches('\n');
    if text.is_empty() {
        String::new()
    } else {
        format!("{trimmed}\n")
    }
}

/// Escapes a chapter title for the canonical `title="…"` attribute (trim + `"` → `'`).
pub fn escape_chapter_marker_title(title: &str) -> String {
    title.trim().replace('"', "'")
}

/// Canonical chapter section marker HTML comment.
pub fn chapter_marker(title: &str) -> String {
    format!(
        "<!-- section: chapter title=\"{}\" -->",
        escape_chapter_marker_title(title)
    )
}

/// Inline note citation `[N](note:id)`.
pub fn insert_note_link(id: &str, display_number: u32) -> String {
    format!("[{display_number}](note:{id})")
}

/// Generic markdown link `[label](url)`.
pub fn link_markdown(label: &str, url: &str) -> String {
    let safe_label = if label.is_empty() { url } else { label };
    format!("[{safe_label}]({url})")
}

fn map_lines(markdown: &str, transform: impl Fn(&str) -> String) -> String {
    let normalized = normalize_newlines(markdown);
    normalized
        .split('\n')
        .map(transform)
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_prefers_bold_and_dash_lists() {
        let out = normalize_canonical_markdown("__bold__\n\n* item\n");
        assert!(out.contains("**bold**"));
        assert!(out.contains("- item"));
        assert!(!out.contains("__bold__"));
    }

    #[test]
    fn normalize_rewrites_dialogue_ascii() {
        let out = normalize_canonical_markdown("--- Who is there?\n");
        assert!(out.contains("— Who is there?"));
        assert!(!out.contains("--- Who"));
    }

    #[test]
    fn normalize_italic_underscore_and_plus_lists() {
        let out = normalize_canonical_markdown("_italic_\n\n+ item\n");
        assert!(out.contains("*italic*"));
        assert!(out.contains("- item"));
        assert!(!out.contains("_italic_"));
    }

    #[test]
    fn normalize_crlf_and_newline_collapse() {
        let out = normalize_canonical_markdown("a\r\nb\r\n\r\n\r\nc\r");
        assert_eq!(out, "a\nb\n\nc\n");
    }

    #[test]
    fn normalize_empty_stays_empty() {
        assert_eq!(normalize_canonical_markdown(""), "");
    }

    #[test]
    fn normalize_does_not_touch_horizontal_rule_dashes() {
        let out = normalize_canonical_markdown("----\n");
        assert!(out.starts_with("----"));
    }

    #[test]
    fn emitters_emit_canonical_forms() {
        assert_eq!(
            chapter_marker("Departure"),
            "<!-- section: chapter title=\"Departure\" -->"
        );
        assert_eq!(insert_note_link("n1", 1), "[1](note:n1)");
        assert_eq!(
            link_markdown("Hexabatz", "https://example.com"),
            "[Hexabatz](https://example.com)"
        );
        assert_eq!(
            link_markdown("", "https://example.com"),
            "[https://example.com](https://example.com)"
        );
    }
}
