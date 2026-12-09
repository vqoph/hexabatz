//! Line-oriented document diff for history preview (LCS + summarize + collapse).
//! Shared SoT for web (WASM) and iOS (UniFFI); formerly lived in `apps/web/lib/documentDiff.ts`.

use serde::{Deserialize, Serialize};

/// Unchanged lines kept before/after each change hunk in the viewer.
pub const DEFAULT_DIFF_CONTEXT: usize = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DiffLineKind {
    Equal,
    Add,
    Remove,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffLine {
    pub kind: DiffLineKind,
    pub text: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub left_line: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub right_line: Option<u32>,
}

/// Marker for a collapsed run of unchanged lines in the diff viewer.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffCollapseLine {
    /// Always `"collapse"` in JSON (matches the TS discriminator).
    pub kind: DiffCollapseKind,
    pub omitted_count: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DiffCollapseKind {
    Collapse,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum DiffDisplayLine {
    Line(DiffLine),
    Collapse(DiffCollapseLine),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct DiffSummary {
    pub additions: u32,
    pub deletions: u32,
}

/// Minimal line diff (LCS) for history preview. Pure — no I/O.
///
/// Empty strings yield no lines (not a single empty line), matching the TS port.
pub fn diff_lines(before: &str, after: &str) -> Vec<DiffLine> {
    let a: Vec<&str> = if before.is_empty() {
        Vec::new()
    } else {
        before.split('\n').collect()
    };
    let b: Vec<&str> = if after.is_empty() {
        Vec::new()
    } else {
        after.split('\n').collect()
    };
    let n = a.len();
    let m = b.len();

    let mut dp = vec![vec![0usize; m + 1]; n + 1];
    for i in (0..n).rev() {
        for j in (0..m).rev() {
            if a[i] == b[j] {
                dp[i][j] = dp[i + 1][j + 1] + 1;
            } else {
                dp[i][j] = dp[i + 1][j].max(dp[i][j + 1]);
            }
        }
    }

    let mut lines = Vec::new();
    let mut i = 0usize;
    let mut j = 0usize;
    let mut left_line: u32 = 1;
    let mut right_line: u32 = 1;
    while i < n && j < m {
        if a[i] == b[j] {
            lines.push(DiffLine {
                kind: DiffLineKind::Equal,
                text: a[i].to_string(),
                left_line: Some(left_line),
                right_line: Some(right_line),
            });
            i += 1;
            j += 1;
            left_line += 1;
            right_line += 1;
        } else if dp[i + 1][j] >= dp[i][j + 1] {
            lines.push(DiffLine {
                kind: DiffLineKind::Remove,
                text: a[i].to_string(),
                left_line: Some(left_line),
                right_line: None,
            });
            i += 1;
            left_line += 1;
        } else {
            lines.push(DiffLine {
                kind: DiffLineKind::Add,
                text: b[j].to_string(),
                left_line: None,
                right_line: Some(right_line),
            });
            j += 1;
            right_line += 1;
        }
    }
    while i < n {
        lines.push(DiffLine {
            kind: DiffLineKind::Remove,
            text: a[i].to_string(),
            left_line: Some(left_line),
            right_line: None,
        });
        i += 1;
        left_line += 1;
    }
    while j < m {
        lines.push(DiffLine {
            kind: DiffLineKind::Add,
            text: b[j].to_string(),
            left_line: None,
            right_line: Some(right_line),
        });
        j += 1;
        right_line += 1;
    }
    lines
}

pub fn summarize_diff(lines: &[DiffLine]) -> DiffSummary {
    let mut additions = 0u32;
    let mut deletions = 0u32;
    for line in lines {
        match line.kind {
            DiffLineKind::Add => additions += 1,
            DiffLineKind::Remove => deletions += 1,
            DiffLineKind::Equal => {}
        }
    }
    DiffSummary {
        additions,
        deletions,
    }
}

/// Truncate long unchanged runs for display: keep `context` equal lines around
/// changes and replace the middle with a collapse marker.
pub fn collapse_unchanged_lines(lines: &[DiffLine], context: usize) -> Vec<DiffDisplayLine> {
    let ctx = context;
    let mut out = Vec::new();
    let mut i = 0usize;

    while i < lines.len() {
        if lines[i].kind != DiffLineKind::Equal {
            out.push(DiffDisplayLine::Line(lines[i].clone()));
            i += 1;
            continue;
        }

        let start = i;
        while i < lines.len() && lines[i].kind == DiffLineKind::Equal {
            i += 1;
        }
        let run = &lines[start..i];
        let at_start = start == 0;
        let at_end = i == lines.len();

        if at_start && at_end {
            // Entire diff is unchanged — keep as-is (caller usually short-circuits).
            for line in run {
                out.push(DiffDisplayLine::Line(line.clone()));
            }
            continue;
        }

        if at_start {
            if run.len() <= ctx {
                for line in run {
                    out.push(DiffDisplayLine::Line(line.clone()));
                }
            } else {
                let omitted = run.len() - ctx;
                out.push(DiffDisplayLine::Collapse(DiffCollapseLine {
                    kind: DiffCollapseKind::Collapse,
                    omitted_count: omitted as u32,
                }));
                for line in &run[run.len() - ctx..] {
                    out.push(DiffDisplayLine::Line(line.clone()));
                }
            }
            continue;
        }

        if at_end {
            if run.len() <= ctx {
                for line in run {
                    out.push(DiffDisplayLine::Line(line.clone()));
                }
            } else {
                for line in &run[..ctx] {
                    out.push(DiffDisplayLine::Line(line.clone()));
                }
                let omitted = run.len() - ctx;
                out.push(DiffDisplayLine::Collapse(DiffCollapseLine {
                    kind: DiffCollapseKind::Collapse,
                    omitted_count: omitted as u32,
                }));
            }
            continue;
        }

        if run.len() <= ctx * 2 {
            for line in run {
                out.push(DiffDisplayLine::Line(line.clone()));
            }
        } else {
            for line in &run[..ctx] {
                out.push(DiffDisplayLine::Line(line.clone()));
            }
            let omitted = run.len() - ctx * 2;
            out.push(DiffDisplayLine::Collapse(DiffCollapseLine {
                kind: DiffCollapseKind::Collapse,
                omitted_count: omitted as u32,
            }));
            for line in &run[run.len() - ctx..] {
                out.push(DiffDisplayLine::Line(line.clone()));
            }
        }
    }

    out
}

pub fn diff_lines_json(before: &str, after: &str) -> String {
    serde_json::to_string(&diff_lines(before, after)).unwrap_or_else(|_| "[]".into())
}

pub fn summarize_diff_json(lines_json: &str) -> String {
    let lines: Vec<DiffLine> = serde_json::from_str(lines_json).unwrap_or_default();
    serde_json::to_string(&summarize_diff(&lines))
        .unwrap_or_else(|_| "{\"additions\":0,\"deletions\":0}".into())
}

pub fn collapse_unchanged_lines_json(lines_json: &str, context: Option<usize>) -> String {
    let lines: Vec<DiffLine> = serde_json::from_str(lines_json).unwrap_or_default();
    let ctx = context.unwrap_or(DEFAULT_DIFF_CONTEXT);
    serde_json::to_string(&collapse_unchanged_lines(&lines, ctx)).unwrap_or_else(|_| "[]".into())
}

#[cfg(test)]
mod tests;
