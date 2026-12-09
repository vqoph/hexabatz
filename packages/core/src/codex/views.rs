//! Ordered id lists for the Codex browse views.

use serde::Serialize;

use super::model::{CodexLayer, CodexOrderKey};
use super::ordering::{compare_document_order, compare_fabula_narration, document_order_ids};

type Compare = fn(&CodexOrderKey, &CodexOrderKey) -> std::cmp::Ordering;

/// Ids of the keys matching `keep`, sorted by `compare`.
fn sorted_ids(
    keys: &[CodexOrderKey],
    keep: impl Fn(&CodexOrderKey) -> bool,
    compare: Compare,
) -> Vec<String> {
    let mut members: Vec<&CodexOrderKey> = keys.iter().filter(|k| keep(k)).collect();
    members.sort_by(|a, b| compare(a, b));
    members.into_iter().map(|k| k.id.clone()).collect()
}

/// Ordered ids per block. A view shows its own layer block, then the unset block;
/// the opposite layer never appears.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexViewsIds {
    pub all: Vec<String>,
    pub fabula_layer: Vec<String>,
    pub fabula_unset: Vec<String>,
    pub sjuzhet_layer: Vec<String>,
    pub sjuzhet_unset: Vec<String>,
}

pub fn codex_views(keys: &[CodexOrderKey]) -> CodexViewsIds {
    let layer = |wanted: CodexLayer| move |k: &CodexOrderKey| k.layer == Some(wanted);
    let unset = |k: &CodexOrderKey| k.layer.is_none();
    CodexViewsIds {
        all: document_order_ids(keys),
        fabula_layer: sorted_ids(keys, layer(CodexLayer::Fabula), compare_fabula_narration),
        fabula_unset: sorted_ids(keys, unset, compare_fabula_narration),
        sjuzhet_layer: sorted_ids(keys, layer(CodexLayer::Sjuzhet), compare_document_order),
        sjuzhet_unset: sorted_ids(keys, unset, compare_document_order),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::codex::test_support::order_key;
    use pretty_assertions::assert_eq;

    #[test]
    fn views_partitions_exclude_opposite_layer() {
        let keys = vec![
            order_key("u", None, None, Some(0), "2024-01-01T00:00:00.000Z"),
            order_key(
                "f",
                Some(CodexLayer::Fabula),
                None,
                Some(1),
                "2024-01-01T00:00:00.000Z",
            ),
            order_key(
                "s",
                Some(CodexLayer::Sjuzhet),
                None,
                None,
                "2024-01-01T00:00:00.000Z",
            ),
        ];
        let views = codex_views(&keys);
        assert_eq!(views.all, vec!["f", "s", "u"]);
        assert_eq!(views.fabula_layer, vec!["f"]);
        assert_eq!(views.fabula_unset, vec!["u"]);
        assert_eq!(views.sjuzhet_layer, vec!["s"]);
        assert_eq!(views.sjuzhet_unset, vec!["u"]);
    }

    #[test]
    fn sjuzhet_block_uses_document_order() {
        let keys = vec![
            order_key("u", None, Some(0), None, "2024-01-02T00:00:00.000Z"),
            order_key(
                "s2",
                Some(CodexLayer::Sjuzhet),
                Some(2),
                None,
                "2024-01-01T00:00:00.000Z",
            ),
            order_key(
                "s1",
                Some(CodexLayer::Sjuzhet),
                Some(1),
                None,
                "2024-06-01T00:00:00.000Z",
            ),
            order_key(
                "f",
                Some(CodexLayer::Fabula),
                Some(0),
                None,
                "2024-01-01T00:00:00.000Z",
            ),
        ];
        let views = codex_views(&keys);
        assert_eq!(views.sjuzhet_layer, vec!["s1", "s2"]);
        assert_eq!(views.sjuzhet_unset, vec!["u"]);
        assert_eq!(views.all, vec!["f", "u", "s1", "s2"]);
    }

    #[test]
    fn fabula_sorts_by_fabula_order_then_document() {
        let keys = vec![
            order_key("u2", None, Some(1), None, "2024-01-01T00:00:00.000Z"),
            order_key("u1", None, Some(0), None, "2024-06-01T00:00:00.000Z"),
            order_key(
                "f2",
                Some(CodexLayer::Fabula),
                Some(0),
                Some(1),
                "2024-01-01T00:00:00.000Z",
            ),
            order_key(
                "f1",
                Some(CodexLayer::Fabula),
                Some(99),
                Some(0),
                "2024-01-01T00:00:00.000Z",
            ),
            order_key(
                "s",
                Some(CodexLayer::Sjuzhet),
                None,
                Some(0),
                "2024-01-01T00:00:00.000Z",
            ),
        ];
        let views = codex_views(&keys);
        assert_eq!(views.fabula_layer, vec!["f1", "f2"]);
        assert_eq!(views.fabula_unset, vec!["u1", "u2"]);
    }
}
