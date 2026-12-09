import { describe, expect, it } from 'vitest';
import { shouldRebindTipTapFromStore } from './markdownWire';

describe('shouldRebindTipTapFromStore', () => {
  it('skips when wire already matches the live editor', () => {
    expect(
      shouldRebindTipTapFromStore({ wireEqualsLive: true, editable: false, hasFocus: true }),
    ).toBe(false);
  });

  it('always rebinds when not editable (read-only peer)', () => {
    expect(
      shouldRebindTipTapFromStore({ wireEqualsLive: false, editable: false, hasFocus: true }),
    ).toBe(true);
    expect(
      shouldRebindTipTapFromStore({ wireEqualsLive: false, editable: false, hasFocus: false }),
    ).toBe(true);
  });

  it('does not clobber a focused editable editor', () => {
    expect(
      shouldRebindTipTapFromStore({ wireEqualsLive: false, editable: true, hasFocus: true }),
    ).toBe(false);
  });

  it('rebinds an unfocused editable editor (reload / normalize)', () => {
    expect(
      shouldRebindTipTapFromStore({ wireEqualsLive: false, editable: true, hasFocus: false }),
    ).toBe(true);
  });
});
