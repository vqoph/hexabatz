//! Pure page-flow pagination over measured block boxes — no DOM.
//! Port of `packages/shared/src/page-layout/document-pagination.ts`.

#[derive(Debug, Clone, PartialEq)]
pub struct PaginationBox {
    pub pos: usize,
    pub height_px: f64,
    pub spacing_before_px: f64,
    pub splittable: bool,
    pub keep_with_next: bool,
    pub occupy_full_page: bool,
    pub kind: Option<PaginationBreakKind>,
}

impl PaginationBox {
    pub fn block(pos: usize, height_px: f64) -> Self {
        Self {
            pos,
            height_px,
            spacing_before_px: 0.0,
            splittable: true,
            keep_with_next: false,
            occupy_full_page: false,
            kind: None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PaginationBreakKind {
    Endnotes,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PaginationLine {
    pub pos: usize,
    pub top_px: f64,
    pub bottom_px: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PaginationBreak {
    pub pos: usize,
    pub trailing_space_px: f64,
    pub kind: Option<PaginationBreakKind>,
    pub offset_in_box_px: Option<f64>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PaginationResult {
    pub breaks: Vec<PaginationBreak>,
    pub page_count: usize,
}

pub struct PaginationInput<'a> {
    pub boxes: &'a [PaginationBox],
    pub content_height_px: f64,
    pub lines_for: Option<&'a dyn Fn(usize) -> Vec<PaginationLine>>,
    pub min_lines_before: usize,
    pub min_lines_after: usize,
}

const EPSILON_PX: f64 = 0.5;
const DEFAULT_MIN_LINES: usize = 2;
const MAX_BREAKS: usize = 5000;

pub fn paginate_document(input: PaginationInput<'_>) -> PaginationResult {
    let min_before = if input.min_lines_before == 0 {
        DEFAULT_MIN_LINES
    } else {
        input.min_lines_before
    };
    let min_after = if input.min_lines_after == 0 {
        DEFAULT_MIN_LINES
    } else {
        input.min_lines_after
    };

    let mut breaks: Vec<PaginationBreak> = Vec::new();
    if !(input.content_height_px > 0.0) || input.boxes.is_empty() {
        return PaginationResult {
            breaks,
            page_count: 1,
        };
    }

    let mut page_top_px = 0.0_f64;
    let mut cursor_px = 0.0_f64;
    let mut page_has_content = false;

    let page_bottom_px = |page_top: f64| page_top + input.content_height_px;

    let open_page = |breaks: &mut Vec<PaginationBreak>,
                     page_top_px: &mut f64,
                     page_has_content: &mut bool,
                     pos: usize,
                     top_px: f64,
                     kind: Option<PaginationBreakKind>,
                     offset_in_box_px: Option<f64>|
     -> bool {
        if let Some(previous) = breaks.last() {
            if pos < previous.pos {
                return false;
            }
            if pos == previous.pos && top_px <= *page_top_px + EPSILON_PX {
                return false;
            }
        }
        if breaks.len() >= MAX_BREAKS {
            return false;
        }
        breaks.push(PaginationBreak {
            pos,
            trailing_space_px: (page_bottom_px(*page_top_px) - top_px).max(0.0),
            kind,
            offset_in_box_px,
        });
        *page_top_px = top_px;
        *page_has_content = false;
        true
    };

    let lines_of = |index: usize| -> Vec<PaginationLine> {
        let Some(box_) = input.boxes.get(index) else {
            return Vec::new();
        };
        if !box_.splittable {
            return Vec::new();
        }
        match input.lines_for {
            Some(f) => f(index),
            None => Vec::new(),
        }
    };

    let following_content_fits = |index: usize, bottom_px: f64, page_top: f64| -> bool {
        let Some(next) = input.boxes.get(index + 1) else {
            return true;
        };
        let lines = lines_of(index + 1);
        let required_px = if !lines.is_empty() {
            let idx = (min_after.min(lines.len())) - 1;
            lines[idx].bottom_px
        } else {
            next.height_px
        };
        bottom_px + next.spacing_before_px + required_px <= page_bottom_px(page_top) + EPSILON_PX
    };

    let split_across_pages = |breaks: &mut Vec<PaginationBreak>,
                              page_top_px: &mut f64,
                              page_has_content: &mut bool,
                              top_px: f64,
                              lines: &[PaginationLine],
                              kind: Option<PaginationBreakKind>| {
        let mut first = 0usize;
        for _ in 0..MAX_BREAKS {
            let mut overflow = first;
            while overflow < lines.len()
                && top_px + lines[overflow].bottom_px <= page_bottom_px(*page_top_px) + EPSILON_PX
            {
                overflow += 1;
            }
            if overflow >= lines.len() {
                return;
            }

            let mut split = overflow;
            if split - first < min_before {
                split = first;
            }
            if lines.len() - split < min_after {
                split = lines.len() - min_after;
            }

            if split <= first {
                let line = &lines[first];
                let line_top_px = top_px + line.top_px;
                if line_top_px <= *page_top_px + EPSILON_PX {
                    return;
                }
                if !open_page(
                    breaks,
                    page_top_px,
                    page_has_content,
                    line.pos,
                    line_top_px,
                    kind,
                    Some(line.top_px),
                ) {
                    return;
                }
                first += 1;
                continue;
            }

            let line = &lines[split];
            if !open_page(
                breaks,
                page_top_px,
                page_has_content,
                line.pos,
                top_px + line.top_px,
                kind,
                Some(line.top_px),
            ) {
                return;
            }
            first = split;
        }
    };

    for index in 0..input.boxes.len() {
        let box_ = &input.boxes[index];
        let top_px = cursor_px + box_.spacing_before_px;
        let bottom_px = top_px + box_.height_px;
        cursor_px = bottom_px;

        if box_.occupy_full_page {
            // Mid-page chapter: finish the current sheet before the virtual full-page
            // chapter box. At page top (e.g. after a paragraph split), skip — a break
            // here would emit a phantom full-page trailing spacer; the handoff break
            // at the following heading starts the chapter sheet instead.
            //
            // When chapter endnotes precede the marker, attach padding to the endnotes
            // widget (applyEndNoteChrome) instead of injecting a second full-page
            // spacer before the marker, whose min-height already owns the chapter sheet.
            if page_has_content && top_px > page_top_px + EPSILON_PX {
                let (break_pos, kind, offset_in_box_px) = if index > 0 {
                    let prev = &input.boxes[index - 1];
                    if prev.kind == Some(PaginationBreakKind::Endnotes) {
                        let prev_bottom = top_px - box_.spacing_before_px;
                        let prev_top = prev_bottom - prev.height_px;
                        (
                            prev.pos,
                            Some(PaginationBreakKind::Endnotes),
                            Some((top_px - prev_top).max(0.0)),
                        )
                    } else {
                        // Block-level handoff at the chapter marker so no tail
                        // lines from the previous paragraph flow onto the sheet.
                        (box_.pos, None, None)
                    }
                } else {
                    (box_.pos, None, None)
                };
                if !open_page(
                    &mut breaks,
                    &mut page_top_px,
                    &mut page_has_content,
                    break_pos,
                    top_px,
                    kind,
                    offset_in_box_px,
                ) {
                    return PaginationResult {
                        page_count: breaks.len() + 1,
                        breaks,
                    };
                }
            }
            if let Some(next) = input.boxes.get(index + 1) {
                // Open at the chapter bottom — not cursor + next.spacing_before.
                // Folding spacing_before into top_px skips that gap in the virtual
                // page model while the live DOM still renders it (e.g. h2
                // margin-top after the transition spacer), so pitch drifts by
                // ~spacing_before on every chapter handoff.
                if !open_page(
                    &mut breaks,
                    &mut page_top_px,
                    &mut page_has_content,
                    next.pos,
                    cursor_px,
                    None,
                    None,
                ) {
                    return PaginationResult {
                        page_count: breaks.len() + 1,
                        breaks,
                    };
                }
            } else {
                page_has_content = true;
            }
            continue;
        }

        if bottom_px <= page_bottom_px(page_top_px) + EPSILON_PX {
            if box_.keep_with_next
                && page_has_content
                && !following_content_fits(index, bottom_px, page_top_px)
            {
                open_page(
                    &mut breaks,
                    &mut page_top_px,
                    &mut page_has_content,
                    box_.pos,
                    top_px,
                    None,
                    None,
                );
            }
            page_has_content = true;
            continue;
        }

        let lines = lines_of(index);
        if lines.len() > 1 {
            split_across_pages(
                &mut breaks,
                &mut page_top_px,
                &mut page_has_content,
                top_px,
                &lines,
                box_.kind,
            );
            page_has_content = true;
            continue;
        }

        if page_has_content {
            open_page(
                &mut breaks,
                &mut page_top_px,
                &mut page_has_content,
                box_.pos,
                top_px,
                box_.kind,
                Some(0.0),
            );
        }
        page_has_content = true;
    }

    PaginationResult {
        page_count: breaks.len() + 1,
        breaks,
    }
}

/// JSON bridge for UniFFI / WASM (`boxes` + `contentHeightPx` [+ optional `lines`] → result).
pub fn paginate_document_json(input_json: &str) -> String {
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct BoxIn {
        pos: usize,
        height_px: f64,
        #[serde(default)]
        spacing_before_px: f64,
        #[serde(default)]
        splittable: bool,
        #[serde(default)]
        keep_with_next: bool,
        #[serde(default)]
        occupy_full_page: bool,
        #[serde(default)]
        kind: Option<String>,
    }
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct LineIn {
        pos: usize,
        top_px: f64,
        bottom_px: f64,
    }
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct In {
        boxes: Vec<BoxIn>,
        content_height_px: f64,
        #[serde(default)]
        lines: Option<Vec<Vec<LineIn>>>,
        #[serde(default)]
        min_lines_before: Option<usize>,
        #[serde(default)]
        min_lines_after: Option<usize>,
    }
    #[derive(serde::Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Out {
        page_count: usize,
        breaks: Vec<BreakOut>,
    }
    #[derive(serde::Serialize)]
    #[serde(rename_all = "camelCase")]
    struct BreakOut {
        pos: usize,
        trailing_space_px: f64,
        #[serde(skip_serializing_if = "Option::is_none")]
        kind: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        offset_in_box_px: Option<f64>,
    }

    let Ok(parsed) = serde_json::from_str::<In>(input_json) else {
        return "{\"pageCount\":1,\"breaks\":[]}".into();
    };
    let boxes: Vec<PaginationBox> = parsed
        .boxes
        .into_iter()
        .map(|b| PaginationBox {
            pos: b.pos,
            height_px: b.height_px,
            spacing_before_px: b.spacing_before_px,
            splittable: b.splittable,
            keep_with_next: b.keep_with_next,
            occupy_full_page: b.occupy_full_page,
            kind: match b.kind.as_deref() {
                Some("endnotes") => Some(PaginationBreakKind::Endnotes),
                _ => None,
            },
        })
        .collect();

    let lines_table: Option<Vec<Vec<PaginationLine>>> = parsed.lines.map(|all| {
        all.into_iter()
            .map(|box_lines| {
                box_lines
                    .into_iter()
                    .map(|l| PaginationLine {
                        pos: l.pos,
                        top_px: l.top_px,
                        bottom_px: l.bottom_px,
                    })
                    .collect()
            })
            .collect()
    });

    let min_before = parsed.min_lines_before.unwrap_or(2);
    let min_after = parsed.min_lines_after.unwrap_or(2);

    let result = match &lines_table {
        Some(table) => {
            let lines_cb = |index: usize| -> Vec<PaginationLine> {
                table.get(index).cloned().unwrap_or_default()
            };
            paginate_document(PaginationInput {
                boxes: &boxes,
                content_height_px: parsed.content_height_px,
                lines_for: Some(&lines_cb),
                min_lines_before: min_before,
                min_lines_after: min_after,
            })
        }
        None => paginate_document(PaginationInput {
            boxes: &boxes,
            content_height_px: parsed.content_height_px,
            lines_for: None,
            min_lines_before: min_before,
            min_lines_after: min_after,
        }),
    };

    let out = Out {
        page_count: result.page_count,
        breaks: result
            .breaks
            .into_iter()
            .map(|b| BreakOut {
                pos: b.pos,
                trailing_space_px: b.trailing_space_px,
                kind: match b.kind {
                    Some(PaginationBreakKind::Endnotes) => Some("endnotes".into()),
                    None => None,
                },
                offset_in_box_px: b.offset_in_box_px,
            })
            .collect(),
    };
    serde_json::to_string(&out).unwrap_or_else(|_| "{\"pageCount\":1,\"breaks\":[]}".into())
}

pub fn endnotes_page_range(
    breaks: &[PaginationBreak],
    widget_pos: usize,
) -> Option<(usize, usize)> {
    let mut first = None;
    let mut last = None;
    for (index, item) in breaks.iter().enumerate() {
        if item.kind != Some(PaginationBreakKind::Endnotes) || item.pos != widget_pos {
            continue;
        }
        if first.is_none() {
            first = Some(index);
        }
        last = Some(index);
    }
    let first = first?;
    let last = last?;
    Some((first + 2, last + 2))
}

#[cfg(test)]
mod tests;
