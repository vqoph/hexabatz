//! Prefix-only emphasis and code delimiter matchers.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EmphasisMatch {
    pub raw: String,
    pub inner: String,
    pub bold: bool,
    pub italic: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CodeInlineMatch {
    pub raw: String,
    pub inner: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FenceLineMatch {
    /// Full fence marker line (` ``` ` or ` ```lang `).
    pub raw: String,
    /// True when the info string is empty — eligible as a **closing** fence.
    /// A bare ``` also opens a fence when not already inside one (context decides).
    pub closing: bool,
}

fn take_delimited(
    src: &str,
    open: &str,
    close: &str,
    require_nonempty_inner: bool,
    bold: bool,
    italic: bool,
) -> Option<EmphasisMatch> {
    if !src.starts_with(open) {
        return None;
    }
    let after_open = &src[open.len()..];
    let close_rel = after_open.find(close)?;
    let inner = &after_open[..close_rel];
    if require_nonempty_inner && inner.is_empty() {
        return None;
    }
    let raw_len = open.len() + close_rel + close.len();
    Some(EmphasisMatch {
        raw: src[..raw_len].to_string(),
        inner: inner.to_string(),
        bold,
        italic,
    })
}

/// Match `***…***`, `___…___`, `**…**`, or `__…__` at the start of `src`.
///
/// `**` / `__` require non-empty inner text; `****` / `____` do not match.
pub fn match_paired_marker_prefix(src: &str) -> Option<EmphasisMatch> {
    take_delimited(src, "***", "***", false, true, true)
        .or_else(|| take_delimited(src, "___", "___", false, true, true))
        .or_else(|| take_delimited(src, "**", "**", true, true, false))
        .or_else(|| take_delimited(src, "__", "__", true, true, false))
}

/// Match `*…*` at the start of `src` (not `**` / `***` openers).
pub fn match_italic_star_prefix(src: &str) -> Option<EmphasisMatch> {
    if !src.starts_with('*') || src[1..].starts_with('*') {
        return None;
    }
    let after_open = &src[1..];
    let close_rel = after_open.find('*')?;
    let inner = &after_open[..close_rel];
    if inner.is_empty() || inner.contains('\n') {
        return None;
    }
    let raw_len = 1 + close_rel + 1;
    Some(EmphasisMatch {
        raw: src[..raw_len].to_string(),
        inner: inner.to_string(),
        bold: false,
        italic: true,
    })
}

/// Match `_…_` at the start of `src` when `_` is not flanked by ASCII alphanumerics.
pub fn match_italic_underscore_prefix(
    src: &str,
    prev_is_ascii_alnum: bool,
) -> Option<EmphasisMatch> {
    if !src.starts_with('_') || src[1..].starts_with('_') || prev_is_ascii_alnum {
        return None;
    }
    let after_open = &src[1..];
    let close_rel = after_open.find('_')?;
    let inner = &after_open[..close_rel];
    let close_idx = 1 + close_rel;
    let next_ch = src[close_idx + 1..].chars().next();
    let next_is_alnum = next_ch.map(|c| c.is_ascii_alphanumeric()).unwrap_or(false);
    if next_is_alnum || inner.is_empty() || inner.contains('\n') {
        return None;
    }
    let raw_len = close_idx + 1;
    Some(EmphasisMatch {
        raw: src[..raw_len].to_string(),
        inner: inner.to_string(),
        bold: false,
        italic: true,
    })
}

/// Match `` `…` `` inline code at the start of `src` (single-line content only).
pub fn match_code_inline_prefix(src: &str) -> Option<CodeInlineMatch> {
    if !src.starts_with('`') {
        return None;
    }
    let after_open = &src[1..];
    let close_rel = after_open.find('`')?;
    let inner = &after_open[..close_rel];
    if inner.is_empty() || inner.contains('\n') {
        return None;
    }
    let raw_len = 1 + close_rel + 1;
    Some(CodeInlineMatch {
        raw: src[..raw_len].to_string(),
        inner: inner.to_string(),
    })
}

/// Detect opening or closing fence marker on a trimmed line (` ``` ` / ` ```lang `).
pub fn match_code_fence_line(line: &str) -> Option<FenceLineMatch> {
    let trimmed = line.trim();
    if !trimmed.starts_with("```") {
        return None;
    }
    let rest = trimmed[3..].trim();
    if !rest.is_empty() && rest.contains('`') {
        return None;
    }
    Some(FenceLineMatch {
        raw: trimmed.to_string(),
        closing: rest.is_empty(),
    })
}

#[cfg(test)]
mod tests;