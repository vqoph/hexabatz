//! Shared builders for Codex unit tests.

use super::model::{CodexCard, CodexCardPosition, CodexLayer, CodexOrderKey, CodexRelation};

pub fn order_key(
    id: &str,
    layer: Option<CodexLayer>,
    order: Option<i32>,
    fabula_order: Option<i32>,
    created: &str,
) -> CodexOrderKey {
    CodexOrderKey {
        id: id.into(),
        order,
        fabula_order,
        layer,
        created_at: created.into(),
    }
}

pub fn document_key(id: &str, order: Option<i32>, created: &str) -> CodexOrderKey {
    order_key(id, None, order, None, created)
}

pub fn card(id: &str) -> CodexCard {
    CodexCard {
        id: id.into(),
        title: String::new(),
        body: String::new(),
        layer: None,
        tags: None,
        color: None,
        position: None,
        order: None,
        fabula_order: None,
        created_at: "2024-01-01T00:00:00.000Z".into(),
        updated_at: "2024-01-01T00:00:00.000Z".into(),
    }
}

pub fn relation(id: &str, source_id: &str, target_id: &str) -> CodexRelation {
    CodexRelation {
        id: id.into(),
        source_id: source_id.into(),
        target_id: target_id.into(),
        label: None,
    }
}

pub fn position(x: f64, y: f64) -> CodexCardPosition {
    CodexCardPosition { x, y }
}
