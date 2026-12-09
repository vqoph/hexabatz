//! Inline emphasis / links → spans (editor markdown subset).

use super::{
    link_re, match_citation_prefix, match_code_inline_prefix, match_italic_star_prefix,
    match_italic_underscore_prefix, match_math_inline_prefix, match_paired_marker_prefix,
    match_smallcaps_prefix, match_strikethrough_prefix, match_subscript_prefix,
    match_superscript_prefix, match_underline_span_prefix, note_link_re,
};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TextSpan {
    pub text: String,
    #[serde(default, skip_serializing_if = "is_false")]
    pub bold: bool,
    #[serde(default, skip_serializing_if = "is_false")]
    pub italic: bool,
    #[serde(default, skip_serializing_if = "is_false")]
    pub code: bool,
    /// When set, this span is a note-link placeholder (`[label](note:id)`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note_id: Option<String>,
}

fn is_false(v: &bool) -> bool {
    !*v
}

fn plain_span(text: &str) -> TextSpan {
    TextSpan {
        text: text.to_string(),
        bold: false,
        italic: false,
        code: false,
        note_id: None,
    }
}

fn span_with_style(text: &str, bold: bool, italic: bool) -> TextSpan {
    TextSpan {
        text: text.to_string(),
        bold,
        italic,
        code: false,
        note_id: None,
    }
}

fn code_span(text: &str) -> TextSpan {
    TextSpan {
        text: text.to_string(),
        bold: false,
        italic: false,
        code: true,
        note_id: None,
    }
}

fn note_link_span(label: &str, note_id: &str) -> TextSpan {
    TextSpan {
        text: label.to_string(),
        bold: false,
        italic: false,
        code: false,
        note_id: Some(note_id.to_string()),
    }
}

fn push_span(spans: &mut Vec<TextSpan>, span: TextSpan) {
    if span.text.is_empty() {
        return;
    }
    if let Some(last) = spans.last_mut() {
        if last.bold == span.bold
            && last.italic == span.italic
            && last.code == span.code
            && last.note_id == span.note_id
            && last.note_id.is_none()
        {
            last.text.push_str(&span.text);
            return;
        }
    }
    spans.push(span);
}

/// Parse inline emphasis / links into spans (editor markdown subset).
pub fn parse_inline_spans(input: &str) -> Vec<TextSpan> {
    let mut spans: Vec<TextSpan> = Vec::new();
    let mut i = 0usize;
    let chars: Vec<char> = input.chars().collect();
    let len = chars.len();

    while i < len {
        let rest: String = chars[i..].iter().collect();

        if let Some(cite) = match_citation_prefix(&rest) {
            push_span(&mut spans, plain_span(&cite.key));
            i += cite.raw.chars().count();
            continue;
        }

        // Prefix-only: mid-string matches must not dump the preceding text as
        // plain (that would skip emphasis before `[N](note:id)` / links).
        if let Some(caps) = note_link_re().captures(&rest) {
            let m = caps.get(0).unwrap();
            if m.start() == 0 {
                let label = caps.get(1).map(|c| c.as_str()).unwrap_or("");
                let note_id = caps.get(2).map(|c| c.as_str()).unwrap_or("");
                if note_id.is_empty() {
                    push_span(&mut spans, plain_span(label));
                } else {
                    push_span(&mut spans, note_link_span(label, note_id));
                }
                i += m.end();
                continue;
            }
        }

        if let Some(span) =
            match_smallcaps_prefix(&rest).or_else(|| match_underline_span_prefix(&rest))
        {
            push_span(&mut spans, plain_span(&span.text));
            i += span.raw.chars().count();
            continue;
        }

        if let Some(caps) = link_re().captures(&rest) {
            let m = caps.get(0).unwrap();
            if m.start() == 0 {
                push_span(
                    &mut spans,
                    plain_span(caps.get(1).map(|c| c.as_str()).unwrap_or("")),
                );
                i += m.end();
                continue;
            }
        }

        // Pandoc order: ~~strike~~ before ~sub~.
        if let Some(m) = match_strikethrough_prefix(&rest)
            .or_else(|| match_subscript_prefix(&rest))
            .or_else(|| match_superscript_prefix(&rest))
            .or_else(|| match_math_inline_prefix(&rest))
        {
            push_span(&mut spans, plain_span(&m.text));
            i += m.raw.chars().count();
            continue;
        }

        // Code spans before emphasis so markers inside `` `…` `` stay literal.
        if let Some(code) = match_code_inline_prefix(&rest) {
            push_span(&mut spans, code_span(&code.inner));
            i += code.raw.chars().count();
            continue;
        }

        if let Some(em) = match_paired_marker_prefix(&rest) {
            push_span(&mut spans, span_with_style(&em.inner, em.bold, em.italic));
            i += em.raw.chars().count();
            continue;
        }

        if let Some(em) = match_italic_star_prefix(&rest) {
            push_span(&mut spans, span_with_style(&em.inner, em.bold, em.italic));
            i += em.raw.chars().count();
            continue;
        }

        let prev_is_alnum = i > 0 && chars[i - 1].is_ascii_alphanumeric();
        if let Some(em) = match_italic_underscore_prefix(&rest, prev_is_alnum) {
            push_span(&mut spans, span_with_style(&em.inner, em.bold, em.italic));
            i += em.raw.chars().count();
            continue;
        }

        push_span(&mut spans, plain_span(&chars[i].to_string()));
        i += 1;
    }

    spans
}

/// JSON array of [`TextSpan`] from `parse_inline_spans`.
pub fn parse_inline_spans_json(markdown: &str) -> String {
    serde_json::to_string(&parse_inline_spans(markdown)).unwrap_or_else(|_| "[]".into())
}

#[cfg(test)]
mod tests;
