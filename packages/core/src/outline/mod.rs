//! Document outline parse.
//! Port of `packages/shared/src/outline/parse-document-outline.ts`.

mod line_target;

pub use line_target::{resolve_outline_line_target, OutlineLineTarget};

use crate::markdown_subset::{chapter_line_re, match_code_fence_line};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

fn atx_heading_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    // Outline intentionally allows H1–H6 (wider than editor subset H1–H3).
    RE.get_or_init(|| Regex::new(r"^(#{1,6})\s+(.+?)\s*$").unwrap())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OutlineNodeType {
    Heading,
    Section,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct OutlineHeading {
    #[serde(rename = "type")]
    pub node_type: OutlineNodeType,
    pub level: usize,
    pub title: String,
    /// 1-based line number in the source markdown.
    pub line: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DocumentOutline {
    pub headings: Vec<OutlineHeading>,
}

/// Parse ATX headings and section chapter markers from markdown.
///
/// Lines inside fenced code blocks are skipped so `#` / chapter markers in
/// code fixtures stay out of the outline.
pub fn parse_document_outline(markdown: &str) -> DocumentOutline {
    let mut headings = Vec::new();
    let mut in_fence = false;
    for (i, line) in markdown.split('\n').enumerate() {
        let line = line.strip_suffix('\r').unwrap_or(line);
        let line_number = i + 1;

        if let Some(fence) = match_code_fence_line(line) {
            if in_fence {
                if fence.closing {
                    in_fence = false;
                }
            } else {
                in_fence = true;
            }
            continue;
        }
        if in_fence {
            continue;
        }

        if let Some(caps) = chapter_line_re().captures(line) {
            headings.push(OutlineHeading {
                node_type: OutlineNodeType::Section,
                level: 1,
                title: caps.get(1).map(|m| m.as_str()).unwrap_or("").to_string(),
                line: line_number,
            });
            continue;
        }

        if let Some(caps) = atx_heading_re().captures(line) {
            headings.push(OutlineHeading {
                node_type: OutlineNodeType::Heading,
                level: caps.get(1).map(|m| m.as_str().len()).unwrap_or(1),
                title: caps
                    .get(2)
                    .map(|m| m.as_str().trim().to_string())
                    .unwrap_or_default(),
                line: line_number,
            });
        }
    }

    DocumentOutline { headings }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_headings_and_sections() {
        let md = "<!-- section: chapter title=\"One\" -->\n\n# Hello\n\n## Sub\n";
        let outline = parse_document_outline(md);
        assert_eq!(outline.headings.len(), 3);
        assert_eq!(outline.headings[0].node_type, OutlineNodeType::Section);
        assert_eq!(outline.headings[0].title, "One");
        assert_eq!(outline.headings[1].title, "Hello");
        assert_eq!(outline.headings[1].level, 1);
        assert_eq!(outline.headings[2].level, 2);
    }

    #[test]
    fn skips_atx_and_chapters_inside_fences() {
        let md = "\
# Real

```
# not a heading
<!-- section: chapter title=\"Nope\" -->
```

## Also real

```rust
# still not
```
";
        let outline = parse_document_outline(md);
        assert_eq!(outline.headings.len(), 2);
        assert_eq!(outline.headings[0].title, "Real");
        assert_eq!(outline.headings[1].title, "Also real");
    }
}
