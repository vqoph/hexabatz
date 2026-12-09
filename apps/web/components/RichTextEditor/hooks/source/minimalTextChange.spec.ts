import { describe, expect, it } from 'vitest';
import { minimalTextChange } from './minimalTextChange';

function applyChange(
  current: string,
  change: { from: number; to: number; insert: string },
): string {
  return current.slice(0, change.from) + change.insert + current.slice(change.to);
}

describe('minimalTextChange', () => {
  it('returns null for identical strings', () => {
    expect(minimalTextChange('abc', 'abc')).toBeNull();
    expect(minimalTextChange('', '')).toBeNull();
  });

  it('inserts in the middle', () => {
    expect(minimalTextChange('ac', 'abc')).toEqual({ from: 1, to: 1, insert: 'b' });
  });

  it('deletes from the middle', () => {
    expect(minimalTextChange('abc', 'ac')).toEqual({ from: 1, to: 2, insert: '' });
  });

  it('replaces a substring', () => {
    expect(minimalTextChange('hello world', 'hello there')).toEqual({
      from: 6,
      to: 11,
      insert: 'there',
    });
  });

  it('handles empty to text', () => {
    expect(minimalTextChange('', 'hello')).toEqual({ from: 0, to: 0, insert: 'hello' });
  });

  it('handles text to empty', () => {
    expect(minimalTextChange('hello', '')).toEqual({ from: 0, to: 5, insert: '' });
  });

  it('appends at end', () => {
    expect(minimalTextChange('hello', 'hello!')).toEqual({ from: 5, to: 5, insert: '!' });
  });

  it('prepends at start', () => {
    expect(minimalTextChange('world', 'hello world')).toEqual({ from: 0, to: 0, insert: 'hello ' });
  });

  it('does not split surrogate pairs when replacing after emoji', () => {
    const change = minimalTextChange('a😀b', 'a😀c');
    expect(change).not.toBeNull();
    expect(applyChange('a😀b', change!)).toBe('a😀c');
  });

  it('does not split surrogate pairs when replacing emoji', () => {
    const change = minimalTextChange('😀', '😁');
    expect(change).not.toBeNull();
    expect(applyChange('😀', change!)).toBe('😁');
  });

  it('applying the change always yields next for varied pairs', () => {
    const pairs: Array<[string, string]> = [
      ['foo', 'bar'],
      ['same prefix', 'same prefix extended'],
      ['trailing', 'trail'],
      ['x', 'xy'],
      ['ab', 'a'],
      ['line1\nline2', 'line1\nline3'],
      ['unicode café', 'unicode coffee'],
      ['before😀after', 'before😁after'],
    ];

    for (const [current, next] of pairs) {
      const change = minimalTextChange(current, next);
      if (current === next) {
        expect(change).toBeNull();
      } else {
        expect(change).not.toBeNull();
        expect(applyChange(current, change!)).toBe(next);
      }
    }
  });

  it('does not split a pair on the suffix side when only the preceding character differs', () => {
    const change = minimalTextChange('x😀', 'y😀');
    expect(change).toEqual({ from: 0, to: 1, insert: 'y' });
  });

  it('replaces the whole pair when pairs share the low surrogate and differ in the high one', () => {
    // U+1F000 = D83C DC00 and U+1F400 = D83D DC00 share their low surrogate.
    const current = 'a\u{1F000}b';
    const next = 'a\u{1F400}b';
    const change = minimalTextChange(current, next);
    expect(change).not.toBeNull();
    expect(change!.from).toBeLessThanOrEqual(change!.to);
    expect(applyChange(current, change!)).toBe(next);
    expect(change).toEqual({ from: 1, to: 3, insert: '\u{1F400}' });
  });

  it('keeps the suffix pair intact when a pair is inserted before an identical pair', () => {
    const current = '\u{1F000}';
    const next = '\u{1F400}\u{1F000}';
    const change = minimalTextChange(current, next);
    expect(change).not.toBeNull();
    expect(applyChange(current, change!)).toBe(next);
  });

  it('round-trips random astral and BMP strings without splitting a surrogate pair', () => {
    // Small deterministic LCG so failures reproduce.
    let seed = 0x2545f491;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const alphabet = ['a', 'b', '\u{1F000}', '\u{1F400}', '\u{1F001}', '\u{1F600}', '\n'];
    const randomString = () =>
      Array.from(
        { length: Math.floor(random() * 7) },
        () => alphabet[Math.floor(random() * 7)],
      ).join('');
    const isHigh = (code: number) => code >= 0xd800 && code <= 0xdbff;
    const isLow = (code: number) => code >= 0xdc00 && code <= 0xdfff;

    for (let i = 0; i < 3000; i++) {
      const current = randomString();
      const next = randomString();
      const change = minimalTextChange(current, next);
      if (current === next) {
        expect(change).toBeNull();
        continue;
      }
      expect(change).not.toBeNull();
      const { from, to } = change!;
      expect(from).toBeGreaterThanOrEqual(0);
      expect(from).toBeLessThanOrEqual(to);
      expect(to).toBeLessThanOrEqual(current.length);
      expect(applyChange(current, change!)).toBe(next);
      // Neither boundary may sit between the halves of a pair in `current`.
      for (const boundary of [from, to]) {
        const splits =
          boundary > 0 &&
          boundary < current.length &&
          isHigh(current.charCodeAt(boundary - 1)) &&
          isLow(current.charCodeAt(boundary));
        expect(splits).toBe(false);
      }
    }
  });
});
