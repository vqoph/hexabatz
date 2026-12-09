//! Document / Fabula / Sjuzhet ordering.

use std::cmp::Ordering;

use super::model::CodexOrderKey;

/// Canonical document order: `order` (missing = 0), then `createdAt` as string, then `id`.
///
/// `createdAt` is compared as a string: the API and clients write canonical ISO-8601
/// (`YYYY-MM-DDTHH:mm:ss.sssZ`), which sorts lexicographically.
pub fn compare_document_order(a: &CodexOrderKey, b: &CodexOrderKey) -> Ordering {
    let by_order = a.order.unwrap_or(0).cmp(&b.order.unwrap_or(0));
    if by_order != Ordering::Equal {
        return by_order;
    }
    let by_time = a.created_at.cmp(&b.created_at);
    if by_time != Ordering::Equal {
        return by_time;
    }
    a.id.cmp(&b.id)
}

/// Fabula narration order: `fabulaOrder` (defined before missing), then document order.
pub(crate) fn compare_fabula_narration(a: &CodexOrderKey, b: &CodexOrderKey) -> Ordering {
    match (a.fabula_order, b.fabula_order) {
        (Some(ao), Some(bo)) if ao != bo => ao.cmp(&bo),
        (Some(_), None) => Ordering::Less,
        (None, Some(_)) => Ordering::Greater,
        _ => compare_document_order(a, b),
    }
}

pub fn document_order_ids(keys: &[CodexOrderKey]) -> Vec<String> {
    let mut sorted: Vec<&CodexOrderKey> = keys.iter().collect();
    sorted.sort_by(|a, b| compare_document_order(a, b));
    sorted.into_iter().map(|k| k.id.clone()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::codex::model::CodexLayer;
    use crate::codex::test_support::{document_key, order_key};
    use pretty_assertions::assert_eq;

    #[test]
    fn document_order_tie_breaks() {
        let cases = [
            (
                document_key("a", None, "2024-01-01T00:00:00.000Z"),
                document_key("b", Some(0), "2024-06-01T00:00:00.000Z"),
                Ordering::Less,
            ),
            (
                document_key("z", Some(0), "2024-01-01T00:00:00.000Z"),
                document_key("a", Some(0), "2024-01-02T00:00:00.000Z"),
                Ordering::Less,
            ),
            (
                document_key("a", Some(0), "2024-01-01T00:00:00.000Z"),
                document_key("b", Some(0), "2024-01-01T00:00:00.000Z"),
                Ordering::Less,
            ),
            (
                document_key("a", Some(0), "t"),
                document_key("b", Some(0), "u"),
                Ordering::Less,
            ),
        ];
        for (a, b, expected) in cases {
            assert_eq!(compare_document_order(&a, &b), expected);
            assert_eq!(
                document_order_ids(&[b.clone(), a.clone()]),
                vec![a.id.clone(), b.id.clone()]
            );
        }
    }

    #[test]
    fn fabula_order_before_document() {
        let a = order_key(
            "a",
            Some(CodexLayer::Fabula),
            Some(0),
            Some(1),
            "2024-01-01T00:00:00.000Z",
        );
        let b = order_key(
            "b",
            Some(CodexLayer::Fabula),
            Some(99),
            Some(0),
            "2024-06-01T00:00:00.000Z",
        );
        assert_eq!(compare_fabula_narration(&a, &b), Ordering::Greater);
    }
}
