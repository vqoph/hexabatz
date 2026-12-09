import { describe, expect, it } from 'vitest';
import { clampUtf16Index } from './documentFindUtils';

describe('clampUtf16Index', () => {
  it('is identity for JS UTF-16 string indices', () => {
    const text = 'a😀b'; // length 4
    expect(clampUtf16Index(text, 0)).toBe(0);
    expect(clampUtf16Index(text, 1)).toBe(1);
    expect(clampUtf16Index(text, 3)).toBe(3);
    expect(clampUtf16Index(text, 4)).toBe(4);
    expect(clampUtf16Index(text, 99)).toBe(4);
    expect(clampUtf16Index(text, -1)).toBe(0);
  });
});
