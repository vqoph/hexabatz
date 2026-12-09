import { describe, expect, it } from 'vitest';
import { MOBILE_VIEWPORT_MAX_WIDTH_PX, MOBILE_VIEWPORT_MQ } from './mobileViewport';

describe('mobileViewport', () => {
  it('exposes a max-width media query aligned with CSS 767px breakpoint', () => {
    expect(MOBILE_VIEWPORT_MQ).toBe(`(max-width: ${MOBILE_VIEWPORT_MAX_WIDTH_PX}px)`);
    expect(MOBILE_VIEWPORT_MAX_WIDTH_PX).toBe(767);
  });
});
