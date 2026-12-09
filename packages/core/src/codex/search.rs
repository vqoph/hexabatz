//! Codex card search (title / body / tags / legacy kind).

use super::model::CodexSearchDoc;

/// Case-insensitive Unicode substring match over title, body, tags, and non-empty kind.
fn card_matches_query(card: &CodexSearchDoc, query: &str) -> bool {
    let q = query.trim().to_lowercase();
    if q.is_empty() {
        return true;
    }
    let mut parts: Vec<&str> = vec![card.title.as_str(), card.body.as_str()];
    if let Some(tags) = &card.tags {
        for tag in tags {
            parts.push(tag.as_str());
        }
    }
    if let Some(kind) = &card.kind {
        let trimmed = kind.trim();
        if !trimmed.is_empty() {
            parts.push(trimmed);
        }
    }
    let haystack = parts.join(" ").to_lowercase();
    haystack.contains(&q)
}

/// Filter cards by query; returns matching ids (preserves input order).
pub fn filter_cards(cards: &[CodexSearchDoc], query: &str) -> Vec<String> {
    cards
        .iter()
        .filter(|c| card_matches_query(c, query))
        .map(|c| c.id.clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn doc(
        id: &str,
        title: &str,
        body: &str,
        tags: Option<Vec<&str>>,
        kind: Option<&str>,
    ) -> CodexSearchDoc {
        CodexSearchDoc {
            id: id.into(),
            title: title.into(),
            body: body.into(),
            tags: tags.map(|t| t.into_iter().map(str::to_string).collect()),
            kind: kind.map(str::to_string),
        }
    }

    #[test]
    fn empty_query_matches_all() {
        let cards = vec![doc("a", "Hello", "", None, None)];
        assert_eq!(filter_cards(&cards, "  "), vec!["a"]);
    }

    #[test]
    fn searches_title_body_tags_kind() {
        let cards = vec![
            doc("1", "Harbor", "", None, None),
            doc("2", "", "deep sea", None, None),
            doc("3", "", "", Some(vec!["Plot"]), None),
            doc("4", "", "", None, Some("Character")),
            doc("5", "", "", None, Some("  ")),
        ];
        assert_eq!(filter_cards(&cards, "harbor"), vec!["1"]);
        assert_eq!(filter_cards(&cards, "SEA"), vec!["2"]);
        assert_eq!(filter_cards(&cards, "plot"), vec!["3"]);
        assert_eq!(filter_cards(&cards, "character"), vec!["4"]);
        assert!(filter_cards(&cards, "zzz").is_empty());
        // Empty kind ignored — no match via kind.
        assert!(filter_cards(&cards[4..5], "x").is_empty());
    }

    #[test]
    fn unicode_lowercasing() {
        let cards = vec![doc("1", "Élias", "", None, None)];
        assert_eq!(filter_cards(&cards, "élias"), vec!["1"]);
    }
}
