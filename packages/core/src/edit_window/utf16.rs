//! UTF-16 index helpers aligned with JS string indices / Swift `NSString`.
//! Port of `packages/shared/src/document/edit-window/utf16-range.ts`.
//!
//! Rust strings are UTF-8. We treat "UTF-16 length" as the JS/Swift convention:
//! for BMP-only markdown (typical Hexabatz docs) char count == UTF-16 length.
//! Surrogate pairs (non-BMP) count as two UTF-16 code units.

/// Half-open UTF-16 range `[location, location + length)`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Utf16Range {
    pub location: usize,
    pub length: usize,
}

impl Utf16Range {
    pub fn end(self) -> usize {
        self.location + self.length
    }
}

/// UTF-16 code-unit length (JS `.length` / `NSString.length`).
pub fn utf16_len(text: &str) -> usize {
    text.encode_utf16().count()
}

/// Byte offset in UTF-8 for a UTF-16 code-unit index.
pub fn byte_offset_for_utf16(text: &str, utf16_index: usize) -> usize {
    if utf16_index == 0 {
        return 0;
    }
    let mut units = 0usize;
    for (byte_idx, ch) in text.char_indices() {
        if units >= utf16_index {
            return byte_idx;
        }
        units += ch.len_utf16();
    }
    text.len()
}

pub fn slice_utf16(text: &str, range: Utf16Range) -> String {
    let total = utf16_len(text);
    let location = range.location.min(total);
    let max_length = total.saturating_sub(location);
    let length = range.length.min(max_length);
    let start = byte_offset_for_utf16(text, location);
    let end = byte_offset_for_utf16(text, location + length);
    text[start..end].to_string()
}

pub fn utf16_offset_of_global_line(global_line: usize, markdown: &str) -> usize {
    if global_line <= 1 {
        return 0;
    }
    let mut location = 0usize;
    let mut current_line = 1usize;
    let total = utf16_len(markdown);
    while current_line < global_line && location < total {
        let from = byte_offset_for_utf16(markdown, location);
        match markdown[from..].find('\n') {
            None => return total,
            Some(rel) => {
                // newline is one UTF-16 unit for ASCII `\n`
                location += utf16_len(&markdown[from..from + rel]) + 1;
                current_line += 1;
            }
        }
    }
    location.min(total)
}

pub fn line_number_at_utf16_offset(offset: usize, markdown: &str) -> usize {
    let total = utf16_len(markdown);
    let probe = offset.min(total);
    let end = byte_offset_for_utf16(markdown, probe);
    let newline_count = markdown[..end].bytes().filter(|&b| b == b'\n').count();
    newline_count + 1
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slice_and_lines() {
        let text = "a\nbc\nd";
        assert_eq!(utf16_len(text), 6);
        assert_eq!(slice_utf16(text, Utf16Range { location: 2, length: 2 }), "bc");
        assert_eq!(utf16_offset_of_global_line(1, text), 0);
        assert_eq!(utf16_offset_of_global_line(2, text), 2);
        assert_eq!(line_number_at_utf16_offset(0, text), 1);
        assert_eq!(line_number_at_utf16_offset(3, text), 2);
    }
}
