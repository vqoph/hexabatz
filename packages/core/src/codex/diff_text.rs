//! Stable multi-line text for history line-diff (snapshot Codex vs current).
//!
//! Callers pass an already-normalized Codex file (tags merged, colors pruned, etc.).

use super::model::{CodexCard, CodexFile, CodexRelation};

/// Empty Codex → `""` so legacy envelopes compare cleanly.
pub fn codex_file_to_diff_text(codex: &CodexFile) -> String {
    if codex.cards.is_empty() && codex.relations.is_empty() {
        return String::new();
    }

    let mut cards: Vec<&CodexCard> = codex.cards.iter().collect();
    cards.sort_by(|a, b| a.id.cmp(&b.id));
    let mut relations: Vec<&CodexRelation> = codex.relations.iter().collect();
    relations.sort_by(|a, b| a.id.cmp(&b.id));

    let mut blocks: Vec<String> = Vec::new();
    for card in cards {
        blocks.push(format_card_diff_block(card));
    }
    for relation in relations {
        blocks.push(format_relation_diff_block(relation));
    }
    blocks.join("\n\n")
}

fn format_card_diff_block(card: &CodexCard) -> String {
    let mut lines: Vec<String> = vec![
        format!("# card {}", card.id),
        format!("title: {}", card.title),
    ];
    if let Some(layer) = card.layer {
        let label = match layer {
            super::model::CodexLayer::Fabula => "fabula",
            super::model::CodexLayer::Sjuzhet => "sjuzhet",
        };
        lines.push(format!("layer: {label}"));
    }
    if let Some(color) = &card.color {
        lines.push(format!("color: {color}"));
    }
    if let Some(tags) = &card.tags {
        if !tags.is_empty() {
            let mut sorted = tags.clone();
            sorted.sort(); // Unicode scalar / code-point order (locale-independent)
            lines.push(format!("tags: {}", sorted.join(", ")));
        }
    }
    if let Some(order) = card.order {
        lines.push(format!("order: {order}"));
    }
    if let Some(fabula_order) = card.fabula_order {
        lines.push(format!("fabulaOrder: {fabula_order}"));
    }
    if let Some(position) = &card.position {
        lines.push(format!(
            "position: {},{}",
            format_coord(position.x),
            format_coord(position.y)
        ));
    }
    lines.push(format!("createdAt: {}", card.created_at));
    lines.push(format!("updatedAt: {}", card.updated_at));
    lines.push("body:".into());
    for line in card.body.split('\n') {
        lines.push(format!("| {line}"));
    }
    lines.join("\n")
}

fn format_relation_diff_block(relation: &CodexRelation) -> String {
    let mut lines: Vec<String> = vec![
        format!("# relation {}", relation.id),
        format!("source: {}", relation.source_id),
        format!("target: {}", relation.target_id),
    ];
    if let Some(label) = &relation.label {
        if !label.is_empty() {
            lines.push(format!("label: {label}"));
        }
    }
    lines.join("\n")
}

fn format_coord(value: f64) -> String {
    if value.fract() == 0.0 && value.is_finite() {
        format!("{}", value as i64)
    } else {
        value.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::codex::model::CodexLayer;
    use crate::codex::test_support::{card, position, relation};
    use pretty_assertions::assert_eq;

    fn sample() -> CodexFile {
        let mut c2 = card("c2");
        c2.title = "Second".into();
        c2.body = "line one\nline two".into();
        c2.layer = Some(CodexLayer::Sjuzhet);
        c2.tags = Some(vec!["Beta".into(), "Alpha".into()]);
        c2.order = Some(1);
        c2.created_at = "2024-01-02T00:00:00.000Z".into();
        c2.updated_at = "2024-01-02T00:00:00.000Z".into();

        let mut c1 = card("c1");
        c1.title = "First".into();
        c1.layer = Some(CodexLayer::Fabula);
        c1.color = Some("coral".into());
        c1.position = Some(position(10.0, 20.5));
        c1.fabula_order = Some(0);

        let mut r1 = relation("r1", "c1", "c2");
        r1.label = Some("knows".into());

        CodexFile {
            cards: vec![c2, c1],
            relations: vec![r1],
        }
    }

    #[test]
    fn empty_file_yields_empty_text() {
        let empty = CodexFile {
            cards: vec![],
            relations: vec![],
        };
        assert_eq!(codex_file_to_diff_text(&empty), "");
    }

    #[test]
    fn sample_file_emits_stable_diff_text() {
        let expected = "\
# card c1
title: First
layer: fabula
color: coral
fabulaOrder: 0
position: 10,20.5
createdAt: 2024-01-01T00:00:00.000Z
updatedAt: 2024-01-01T00:00:00.000Z
body:
| 

# card c2
title: Second
layer: sjuzhet
tags: Alpha, Beta
order: 1
createdAt: 2024-01-02T00:00:00.000Z
updatedAt: 2024-01-02T00:00:00.000Z
body:
| line one
| line two

# relation r1
source: c1
target: c2
label: knows";
        assert_eq!(codex_file_to_diff_text(&sample()), expected);

        // Legacy `kind` on the wire is ignored and never emitted.
        let json = r#"{"cards":[{"id":"c1","title":"Hero","body":"x","kind":"character",
            "tags":["Protagonist"],"createdAt":"2024-01-01T00:00:00.000Z",
            "updatedAt":"2024-01-01T00:00:00.000Z"}],"relations":[]}"#;
        let text = crate::codex::codex_file_to_diff_text_json(json);
        assert!(text.contains("tags: Protagonist"));
        assert!(!text.contains("kind:"));
    }
}
