//! Chapter marker line detect / rewrite / blank-line-block move.
//! Port of iOS `ChapterMarkerMarkdown` pure markdown ops.

use crate::canonical_markdown::chapter_marker;
use crate::markdown_subset::{chapter_line_re, normalize_newlines};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChapterMoveDirection {
    Up,
    Down,
}

impl ChapterMoveDirection {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "up" => Some(Self::Up),
            "down" => Some(Self::Down),
            _ => None,
        }
    }
}

/// Whether `line` is a canonical chapter HTML comment marker occupying the whole line.
pub fn is_chapter_marker_line(line: &str) -> bool {
    chapter_line_re().is_match(line)
}

/// Extracts the chapter title from a marker line, or `None` when not a marker.
pub fn chapter_title_from_line(line: &str) -> Option<String> {
    chapter_line_re()
        .captures(line)
        .and_then(|caps| caps.get(1).map(|m| m.as_str().to_string()))
}

/// Replaces the title in a single chapter marker line; non-marker lines unchanged.
pub fn rewrite_chapter_marker_title(line: &str, title: &str) -> String {
    if is_chapter_marker_line(line) {
        chapter_marker(title)
    } else {
        line.to_string()
    }
}

/// Rewrites the marker at 1-based `line_index`; returns `markdown` unchanged when invalid.
pub fn rewrite_chapter_marker_title_at_line(
    markdown: &str,
    line_index_1_based: usize,
    title: &str,
) -> String {
    mutate_line(markdown, line_index_1_based, |line| {
        rewrite_chapter_marker_title(line, title)
    })
}

/// Whether the chapter marker at 1-based `line` can move in `direction`.
pub fn can_move_chapter_marker(
    markdown: &str,
    line: usize,
    direction: ChapterMoveDirection,
) -> bool {
    let lines = normalize_lines(markdown);
    let index = line.wrapping_sub(1);
    if index >= lines.len() || !is_chapter_marker_line(&lines[index]) {
        return false;
    }
    let Some(location) = locate_block(line, &lines) else {
        return false;
    };
    match direction {
        ChapterMoveDirection::Up => location.block_index > 0,
        ChapterMoveDirection::Down => location.block_index + 1 < location.block_count,
    }
}

/// Relocates only the chapter marker line across a blank-line-separated block.
pub fn move_chapter_marker_line(
    markdown: &str,
    line_index_1_based: usize,
    direction: ChapterMoveDirection,
) -> String {
    let lines = normalize_lines(markdown);
    let index = line_index_1_based.wrapping_sub(1);
    if index >= lines.len() || !is_chapter_marker_line(&lines[index]) {
        return markdown.to_string();
    }
    let Some(location) = locate_block(line_index_1_based, &lines) else {
        return markdown.to_string();
    };

    let source_block_index = location.block_index;
    match direction {
        ChapterMoveDirection::Up if source_block_index == 0 => return markdown.to_string(),
        ChapterMoveDirection::Down if source_block_index + 1 >= location.block_count => {
            return markdown.to_string();
        }
        _ => {}
    }

    let mut blocks = split_blocks(&lines);
    let marker_line = blocks[source_block_index].remove(location.offset_in_block);
    let removed_empty_source = if blocks[source_block_index].is_empty() {
        blocks.remove(source_block_index);
        true
    } else {
        false
    };

    let insert_index = match direction {
        ChapterMoveDirection::Up => source_block_index - 1,
        ChapterMoveDirection::Down => {
            if removed_empty_source {
                source_block_index + 1
            } else {
                source_block_index + 2
            }
        }
    };

    blocks.insert(insert_index, vec![marker_line]);
    join_blocks(&blocks, markdown_has_trailing_newline(markdown))
}

/// Moves the marker at `line_index_1_based` by `steps` blank-line blocks (negative = up).
pub fn move_chapter_marker_line_by_steps(
    markdown: &str,
    line_index_1_based: usize,
    steps: i32,
) -> String {
    if steps == 0 {
        return markdown.to_string();
    }
    let mut result = markdown.to_string();
    let mut line = line_index_1_based;
    let direction = if steps < 0 {
        ChapterMoveDirection::Up
    } else {
        ChapterMoveDirection::Down
    };
    let lines = normalize_lines(markdown);
    if line == 0 || line - 1 >= lines.len() {
        return markdown.to_string();
    }
    let marker = lines[line - 1].clone();
    for _ in 0..steps.unsigned_abs() {
        if !can_move_chapter_marker(&result, line, direction) {
            break;
        }
        result = move_chapter_marker_line(&result, line, direction);
        let next_lines = normalize_lines(&result);
        match next_lines.iter().position(|l| l == &marker) {
            Some(new_index) => line = new_index + 1,
            None => break,
        }
    }
    result
}

fn normalize_lines(markdown: &str) -> Vec<String> {
    normalize_newlines(markdown)
        .split('\n')
        .map(str::to_string)
        .collect()
}

fn mutate_line(
    markdown: &str,
    line_index_1_based: usize,
    transform: impl Fn(&str) -> String,
) -> String {
    let mut lines = normalize_lines(markdown);
    let index = line_index_1_based.wrapping_sub(1);
    if index >= lines.len() {
        return markdown.to_string();
    }
    let updated = transform(&lines[index]);
    if updated == lines[index] {
        return markdown.to_string();
    }
    lines[index] = updated;
    join_lines(&lines, markdown_has_trailing_newline(markdown))
}

fn is_blank_line(line: &str) -> bool {
    line.trim().is_empty()
}

fn split_blocks(lines: &[String]) -> Vec<Vec<String>> {
    let mut blocks: Vec<Vec<String>> = Vec::new();
    let mut current: Vec<String> = Vec::new();
    for line in lines {
        if is_blank_line(line) {
            if !current.is_empty() {
                blocks.push(std::mem::take(&mut current));
            }
        } else {
            current.push(line.clone());
        }
    }
    if !current.is_empty() {
        blocks.push(current);
    }
    blocks
}

struct BlockLocation {
    block_index: usize,
    offset_in_block: usize,
    block_count: usize,
}

fn locate_block(line_index_1_based: usize, lines: &[String]) -> Option<BlockLocation> {
    let target = line_index_1_based.wrapping_sub(1);
    if target >= lines.len() || is_blank_line(&lines[target]) {
        return None;
    }

    let mut block_index: isize = -1;
    let mut block_start = 0usize;
    let mut in_block = false;
    let mut hit: Option<(usize, usize)> = None;
    for (i, line) in lines.iter().enumerate() {
        if is_blank_line(line) {
            in_block = false;
            continue;
        }
        if !in_block {
            block_index += 1;
            block_start = i;
            in_block = true;
        }
        if i == target {
            hit = Some((block_index as usize, target - block_start));
        }
    }
    let (bi, offset) = hit?;
    Some(BlockLocation {
        block_index: bi,
        offset_in_block: offset,
        block_count: (block_index + 1) as usize,
    })
}

fn join_blocks(blocks: &[Vec<String>], trailing_newline: bool) -> String {
    let joined = blocks
        .iter()
        .map(|b| b.join("\n"))
        .collect::<Vec<_>>()
        .join("\n\n");
    if trailing_newline && !joined.is_empty() {
        format!("{joined}\n")
    } else {
        joined
    }
}

fn join_lines(lines: &[String], trailing_newline: bool) -> String {
    let joined = lines.join("\n");
    if trailing_newline && !joined.is_empty() {
        format!("{joined}\n")
    } else {
        joined
    }
}

fn markdown_has_trailing_newline(markdown: &str) -> bool {
    markdown.ends_with('\n')
}

#[cfg(test)]
mod tests;
