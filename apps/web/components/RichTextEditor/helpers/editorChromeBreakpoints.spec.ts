import { describe, expect, it } from 'vitest';
import {
  TOOLBAR_FORMAT_GROUPS_COLLAPSE_MAX_WIDTH,
  TOOLBAR_FORMAT_GROUPS_INLINE_MIN_WIDTH,
  shouldCollapseFormatToolbarGroups,
} from './editorChromeBreakpoints';

describe('editorChromeBreakpoints', () => {
  it('keeps format-group collapse and expand thresholds adjacent', () => {
    expect(TOOLBAR_FORMAT_GROUPS_INLINE_MIN_WIDTH).toBe(
      TOOLBAR_FORMAT_GROUPS_COLLAPSE_MAX_WIDTH + 1,
    );
  });

  it('collapses format groups at the intermediate toolbar width', () => {
    expect(shouldCollapseFormatToolbarGroups(TOOLBAR_FORMAT_GROUPS_COLLAPSE_MAX_WIDTH)).toBe(true);
    expect(shouldCollapseFormatToolbarGroups(TOOLBAR_FORMAT_GROUPS_INLINE_MIN_WIDTH)).toBe(false);
  });
});
