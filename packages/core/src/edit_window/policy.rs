//! Thresholds and shift rules for the sliding 3-slot edit window.
//! Port of `packages/shared/src/document/edit-window/edit-window-policy.ts`.

pub const ACTIVATION_THRESHOLD_UTF16: usize = 80_000;
pub const FALLBACK_CHUNK_UTF16: usize = 60_000;
pub const SOFT_WINDOW_CAP_UTF16: usize = 180_000;
pub const TYPING_QUIET_PERIOD_MS: u64 = 400;
pub const EDGE_TRIGGER_PX: u32 = 72;
pub const MINIMUM_LOADER_DISPLAY_MS: u64 = 280;

pub fn should_use_edit_window(content_utf16_count: usize) -> bool {
    content_utf16_count > ACTIVATION_THRESHOLD_UTF16
}

/// Whether a voluntary window shift is allowed (no mid-keystroke remount).
pub fn can_shift_edit_window(
    is_focused: bool,
    milliseconds_since_last_edit: Option<u64>,
) -> bool {
    if !is_focused {
        return true;
    }
    match milliseconds_since_last_edit {
        None => true,
        Some(ms) => ms >= TYPING_QUIET_PERIOD_MS,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn policy_threshold() {
        assert!(!should_use_edit_window(ACTIVATION_THRESHOLD_UTF16));
        assert!(should_use_edit_window(ACTIVATION_THRESHOLD_UTF16 + 1));
        // Short content stays outside the sliding window.
        let below: String = "a".repeat(1_000);
        assert!(crate::edit_window::DocumentEditWindow::make(&below, 0).is_none());
    }

    #[test]
    fn quiet_period() {
        assert!(!can_shift_edit_window(true, Some(100)));
        assert!(can_shift_edit_window(true, Some(400)));
        assert!(can_shift_edit_window(false, Some(0)));
    }
}
