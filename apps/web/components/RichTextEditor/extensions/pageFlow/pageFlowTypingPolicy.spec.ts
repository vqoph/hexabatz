import { describe, expect, it } from 'vitest';
import {
  pageFlowDebouncedAction,
  allowsIdleFullPaginateWhileFocused,
  isStructuralDocRemount,
  shouldSkipIdlePaginateWhileFocused,
  shouldHonorPageFlowRequest,
  pageFlowDestinationGeometryKey,
  pageFlowRequestKindFromEvent,
} from './pageFlowTypingPolicy';

describe('pageFlowTypingPolicy', () => {
  it('focused typing uses remap-only after debounce', () => {
    expect(pageFlowDebouncedAction(true)).toBe('remapOnly');
    expect(pageFlowDebouncedAction(true, 'typing')).toBe('remapOnly');
  });

  it('unfocused debounce paginates', () => {
    expect(pageFlowDebouncedAction(false)).toBe('paginate');
  });

  it('structural remount paginates even while focused', () => {
    expect(pageFlowDebouncedAction(true, 'remount')).toBe('paginate');
  });

  it('detects edit-window-sized content replaces as remounts', () => {
    expect(isStructuralDocRemount(12_000, 11_500)).toBe(true);
    expect(isStructuralDocRemount(100, 105)).toBe(false);
  });

  it('suppresses idle full paginate while focused', () => {
    expect(allowsIdleFullPaginateWhileFocused).toBe(false);
    expect(shouldSkipIdlePaginateWhileFocused(true)).toBe(true);
    expect(shouldSkipIdlePaginateWhileFocused(false)).toBe(false);
  });

  it('ignores idle PageFlow requests while focused (typing / endnotes debounce)', () => {
    expect(shouldHonorPageFlowRequest(true, 'idle')).toBe(false);
    expect(shouldHonorPageFlowRequest(true)).toBe(false);
    expect(shouldHonorPageFlowRequest(false, 'idle')).toBe(true);
  });

  it('honors geometry and remount PageFlow requests even while focused', () => {
    expect(shouldHonorPageFlowRequest(true, 'geometry')).toBe(true);
    expect(shouldHonorPageFlowRequest(true, 'remount')).toBe(true);
  });

  it('treats assembled-markdown provider updates as the same destination geometry', () => {
    const dest = {
      pageLayout: { preset: 'pocket' },
      typographyId: 'literata',
      locale: 'en',
    };
    expect(pageFlowDestinationGeometryKey(dest)).toBe(pageFlowDestinationGeometryKey({ ...dest }));
  });

  it('reads PageFlow request kind from the event detail', () => {
    expect(
      pageFlowRequestKindFromEvent(new CustomEvent('x', { detail: { kind: 'remount' } })),
    ).toBe('remount');
    expect(
      pageFlowRequestKindFromEvent(new CustomEvent('x', { detail: { kind: 'geometry' } })),
    ).toBe('geometry');
    expect(pageFlowRequestKindFromEvent(new CustomEvent('x'))).toBe('idle');
  });
});
