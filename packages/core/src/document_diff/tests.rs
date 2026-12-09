use super::*;
use pretty_assertions::assert_eq;

fn equal(text: &str, n: u32) -> DiffLine {
    DiffLine {
        kind: DiffLineKind::Equal,
        text: text.to_string(),
        left_line: Some(n),
        right_line: Some(n),
    }
}

fn add(text: &str, right: u32) -> DiffLine {
    DiffLine {
        kind: DiffLineKind::Add,
        text: text.to_string(),
        left_line: None,
        right_line: Some(right),
    }
}

fn remove(text: &str, left: u32) -> DiffLine {
    DiffLine {
        kind: DiffLineKind::Remove,
        text: text.to_string(),
        left_line: Some(left),
        right_line: None,
    }
}

#[test]
fn diff_marks_additions_and_deletions() {
    let lines = diff_lines("a\nb\nc", "a\nx\nc");
    assert_eq!(
        lines,
        vec![equal("a", 1), remove("b", 2), add("x", 2), equal("c", 3),]
    );
    assert_eq!(
        summarize_diff(&lines),
        DiffSummary {
            additions: 1,
            deletions: 1
        }
    );
}

#[test]
fn diff_handles_empty_before() {
    let lines = diff_lines("", "hello");
    assert_eq!(lines, vec![add("hello", 1)]);
}

#[test]
fn diff_equal_texts_are_all_equal() {
    let lines = diff_lines("a\nb\nc", "a\nb\nc");
    assert_eq!(lines.len(), 3);
    assert!(lines.iter().all(|l| l.kind == DiffLineKind::Equal));
    assert_eq!(
        summarize_diff(&lines),
        DiffSummary {
            additions: 0,
            deletions: 0
        }
    );
}

#[test]
fn collapse_keeps_short_unchanged_runs() {
    let cases = [
        (
            vec![equal("a", 1), equal("b", 2), add("x", 3), equal("c", 3)],
            3,
        ),
        (vec![equal("a", 1), equal("b", 2), equal("c", 3)], 1),
    ];
    for (lines, context) in cases {
        let display = collapse_unchanged_lines(&lines, context);
        assert_eq!(
            display,
            lines
                .into_iter()
                .map(DiffDisplayLine::Line)
                .collect::<Vec<_>>()
        );
    }
}

#[test]
fn collapse_middle_run_with_context_3() {
    let middle: Vec<DiffLine> = (0..10).map(|i| equal(&format!("m{i}"), i + 2)).collect();
    let mut lines = vec![add("x", 1)];
    lines.extend(middle);
    lines.push(remove("y", 12));
    let display = collapse_unchanged_lines(&lines, 3);
    assert_eq!(
        display,
        vec![
            DiffDisplayLine::Line(add("x", 1)),
            DiffDisplayLine::Line(equal("m0", 2)),
            DiffDisplayLine::Line(equal("m1", 3)),
            DiffDisplayLine::Line(equal("m2", 4)),
            DiffDisplayLine::Collapse(DiffCollapseLine {
                kind: DiffCollapseKind::Collapse,
                omitted_count: 4,
            }),
            DiffDisplayLine::Line(equal("m7", 9)),
            DiffDisplayLine::Line(equal("m8", 10)),
            DiffDisplayLine::Line(equal("m9", 11)),
            DiffDisplayLine::Line(remove("y", 12)),
        ]
    );
}

#[test]
fn collapse_leading_and_trailing_with_context_3() {
    let leading: Vec<DiffLine> = (0..8).map(|i| equal(&format!("L{i}"), i + 1)).collect();
    let trailing: Vec<DiffLine> = (0..8).map(|i| equal(&format!("T{i}"), i + 10)).collect();
    let mut lines = leading;
    lines.push(add("change", 9));
    lines.extend(trailing);

    let display = collapse_unchanged_lines(&lines, 3);
    assert_eq!(
        display,
        vec![
            DiffDisplayLine::Collapse(DiffCollapseLine {
                kind: DiffCollapseKind::Collapse,
                omitted_count: 5,
            }),
            DiffDisplayLine::Line(equal("L5", 6)),
            DiffDisplayLine::Line(equal("L6", 7)),
            DiffDisplayLine::Line(equal("L7", 8)),
            DiffDisplayLine::Line(add("change", 9)),
            DiffDisplayLine::Line(equal("T0", 10)),
            DiffDisplayLine::Line(equal("T1", 11)),
            DiffDisplayLine::Line(equal("T2", 12)),
            DiffDisplayLine::Collapse(DiffCollapseLine {
                kind: DiffCollapseKind::Collapse,
                omitted_count: 5,
            }),
        ]
    );
}

#[test]
fn json_round_trips_match_ts_shape() {
    let json = diff_lines_json("a\nb", "a\nc");
    let parsed: serde_json::Value = serde_json::from_str(&json).unwrap();
    assert_eq!(parsed[0]["kind"], "equal");
    assert_eq!(parsed[0]["leftLine"], 1);
    assert_eq!(parsed[1]["kind"], "remove");
    assert!(parsed[1].get("rightLine").is_none());
    assert_eq!(parsed[2]["kind"], "add");
    assert!(parsed[2].get("leftLine").is_none());

    let summary = summarize_diff_json(&json);
    let summary_v: serde_json::Value = serde_json::from_str(&summary).unwrap();
    assert_eq!(summary_v["additions"], 1);
    assert_eq!(summary_v["deletions"], 1);
}
