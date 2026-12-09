//! Sliding 3-slot edit window (`prev | current | next`).
//! Port of `packages/shared/src/document/edit-window/edit-window.ts`.

use super::policy::should_use_edit_window;
use super::segment_index::DocumentSegmentIndex;
use super::utf16::{
    line_number_at_utf16_offset, slice_utf16, utf16_len, utf16_offset_of_global_line, Utf16Range,
};

#[derive(Debug, Clone, PartialEq, Eq)]
struct MountedSlots {
    segment_range: (usize, usize),
    absolute_range: Utf16Range,
}

/// Sliding 3-slot edit window over a full markdown document.
#[derive(Debug, Clone)]
pub struct DocumentEditWindow {
    full_content: String,
    segments: DocumentSegmentIndex,
    center_index: usize,
    mounted_markdown: String,
    mounted_absolute_range: Utf16Range,
    mounted_segment_range: (usize, usize),
}

impl DocumentEditWindow {
    pub fn full_content(&self) -> &str {
        &self.full_content
    }

    pub fn segments(&self) -> &DocumentSegmentIndex {
        &self.segments
    }

    pub fn center_index(&self) -> usize {
        self.center_index
    }

    pub fn mounted_markdown(&self) -> &str {
        &self.mounted_markdown
    }

    pub fn mounted_absolute_range(&self) -> Utf16Range {
        self.mounted_absolute_range
    }

    pub fn mounted_segment_range(&self) -> (usize, usize) {
        self.mounted_segment_range
    }

    pub fn segment_count(&self) -> usize {
        self.segments.count()
    }

    pub fn can_shift_backward(&self) -> bool {
        self.mounted_segment_range.0 > 0
    }

    pub fn can_shift_forward(&self) -> bool {
        self.mounted_segment_range.1 + 1 < self.segments.count()
    }

    pub fn make(full_content: &str, preferred_absolute_offset: usize) -> Option<Self> {
        if !should_use_edit_window(utf16_len(full_content)) {
            return None;
        }
        let segments = DocumentSegmentIndex::build(full_content);
        let center = segments
            .index_containing_absolute_offset(preferred_absolute_offset)
            .unwrap_or(0);
        Some(Self::new(full_content.to_string(), segments, center))
    }

    fn new(full_content: String, segments: DocumentSegmentIndex, center_index: usize) -> Self {
        let clamped_center = if segments.count() == 0 {
            0
        } else {
            center_index.min(segments.count() - 1)
        };
        let mounted = Self::compute_mounted_slots(&segments, clamped_center);
        let mounted_markdown = slice_utf16(&full_content, mounted.absolute_range);
        Self {
            full_content,
            segments,
            center_index: clamped_center,
            mounted_markdown,
            mounted_absolute_range: mounted.absolute_range,
            mounted_segment_range: mounted.segment_range,
        }
    }

    pub fn absolute_offset(&self, from_local: usize) -> usize {
        self.mounted_absolute_range.location + from_local
    }

    pub fn local_offset(&self, from_absolute: usize) -> Option<usize> {
        let start = self.mounted_absolute_range.location;
        let end = start + self.mounted_absolute_range.length;
        if from_absolute < start || from_absolute > end {
            None
        } else {
            Some(from_absolute - start)
        }
    }

    /// 1-based line within `mounted_markdown` for a global 1-based line, when visible.
    pub fn local_line(&self, global_line: usize) -> Option<usize> {
        if global_line < 1 {
            return None;
        }
        let absolute = utf16_offset_of_global_line(global_line, &self.full_content);
        let local = self.local_offset(absolute)?;
        Some(line_number_at_utf16_offset(local, &self.mounted_markdown))
    }

    pub fn splice(&mut self, local_markdown: &str) {
        let prefix = slice_utf16(
            &self.full_content,
            Utf16Range {
                location: 0,
                length: self.mounted_absolute_range.location,
            },
        );
        let suffix_start = self.mounted_absolute_range.end();
        let total = utf16_len(&self.full_content);
        let suffix = if suffix_start < total {
            slice_utf16(
                &self.full_content,
                Utf16Range {
                    location: suffix_start,
                    length: total - suffix_start,
                },
            )
        } else {
            String::new()
        };
        let next_full = format!("{prefix}{local_markdown}{suffix}");
        let preferred = self.mounted_absolute_range.location
            + (utf16_len(local_markdown) / 2).min(utf16_len(local_markdown));
        self.rebuild(&next_full, preferred);
    }

    pub fn replace_full_content(&mut self, next_full: &str, preferred_absolute_offset: usize) {
        self.rebuild(next_full, preferred_absolute_offset);
    }

    pub fn shift(&mut self, delta: isize) -> bool {
        if delta == 0 {
            return false;
        }
        let next = self.center_index as isize + delta;
        if next < 0 || next as usize >= self.segments.count() {
            return false;
        }
        self.center_index = next as usize;
        let mounted = Self::compute_mounted_slots(&self.segments, self.center_index);
        self.mounted_segment_range = mounted.segment_range;
        self.mounted_absolute_range = mounted.absolute_range;
        self.mounted_markdown = slice_utf16(&self.full_content, mounted.absolute_range);
        true
    }

    pub fn focus_absolute_offset(&mut self, absolute_offset: usize) {
        let Some(index) = self
            .segments
            .index_containing_absolute_offset(absolute_offset)
        else {
            return;
        };
        if index >= self.mounted_segment_range.0
            && index <= self.mounted_segment_range.1
            && index == self.center_index
        {
            return;
        }
        self.center_index = index;
        let mounted = Self::compute_mounted_slots(&self.segments, self.center_index);
        self.mounted_segment_range = mounted.segment_range;
        self.mounted_absolute_range = mounted.absolute_range;
        self.mounted_markdown = slice_utf16(&self.full_content, mounted.absolute_range);
    }

    pub fn focus_global_line(&mut self, global_line: usize) {
        let absolute = utf16_offset_of_global_line(global_line, &self.full_content);
        self.focus_absolute_offset(absolute);
    }

    fn rebuild(&mut self, full_content: &str, preferred_absolute_offset: usize) {
        self.full_content = full_content.to_string();
        self.segments = DocumentSegmentIndex::build(full_content);
        let center = self
            .segments
            .index_containing_absolute_offset(preferred_absolute_offset)
            .unwrap_or(0);
        self.center_index = center;
        let mounted = Self::compute_mounted_slots(&self.segments, self.center_index);
        self.mounted_segment_range = mounted.segment_range;
        self.mounted_absolute_range = mounted.absolute_range;
        self.mounted_markdown = slice_utf16(full_content, mounted.absolute_range);
    }

    fn compute_mounted_slots(
        segments: &DocumentSegmentIndex,
        center_index: usize,
    ) -> MountedSlots {
        if segments.count() == 0 {
            return MountedSlots {
                segment_range: (0, 0),
                absolute_range: Utf16Range {
                    location: 0,
                    length: 0,
                },
            };
        }
        let center = center_index.min(segments.count() - 1);
        let lower = center.saturating_sub(1);
        let upper = (center + 1).min(segments.count() - 1);
        let start = segments.at(lower).location;
        let last = segments.at(upper);
        let end = last.end();
        MountedSlots {
            segment_range: (lower, upper),
            absolute_range: Utf16Range {
                location: start,
                length: end.saturating_sub(start),
            },
        }
    }
}
