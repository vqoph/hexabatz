import { describe, expect, it } from 'vitest';
import {
  decideEditWindowPersist,
  shouldRejectAssembledBodyShrink,
} from './editWindowPersistPolicy';

describe('decideEditWindowPersist', () => {
  it('ignores identical local and mounted markdown', () => {
    expect(
      decideEditWindowPersist({
        localMarkdown: 'hello world',
        mountedMarkdown: 'hello world',
      }),
    ).toEqual({ action: 'ignore' });
  });

  it('ignores trailing whitespace drift after remount', () => {
    expect(
      decideEditWindowPersist({
        localMarkdown: 'hello\n\n',
        mountedMarkdown: 'hello',
      }),
    ).toEqual({ action: 'ignore' });
  });

  it('ignores a partial serialize that shrinks the mounted range below 50%', () => {
    const mounted = 'x'.repeat(100);
    expect(
      decideEditWindowPersist({
        localMarkdown: 'x'.repeat(40),
        mountedMarkdown: mounted,
      }),
    ).toEqual({ action: 'ignore' });
  });

  it('ignores a local buffer that is half the mounted window', () => {
    expect(
      decideEditWindowPersist({
        localMarkdown: 'only a fragment',
        mountedMarkdown: 'm'.repeat(10_000),
      }),
    ).toEqual({ action: 'ignore' });
  });

  it('splices real edits that pass the mounted-length floor', () => {
    const local = 'x'.repeat(60);
    expect(
      decideEditWindowPersist({
        localMarkdown: local,
        mountedMarkdown: 'x'.repeat(100),
      }),
    ).toEqual({ action: 'splice', localMarkdown: local });
  });

  it('splices a real in-window edit against the TipTap baseline', () => {
    const baseline = 'Hello world paragraph.\n\nSecond paragraph.';
    const edited = 'Hello world paragraph!\n\nSecond paragraph.';
    expect(
      decideEditWindowPersist({
        localMarkdown: edited,
        mountedMarkdown: baseline,
      }),
    ).toEqual({ action: 'splice', localMarkdown: edited });
  });
});

describe('shouldRejectAssembledBodyShrink', () => {
  it('allows growth and unchanged length', () => {
    expect(
      shouldRejectAssembledBodyShrink({
        previousFull: 'abcdefghij',
        nextFull: 'abcdefghijkl',
      }),
    ).toBe(false);
  });

  it('allows small shrink from explicit deletes', () => {
    expect(
      shouldRejectAssembledBodyShrink({
        previousFull: 'abcdefghij',
        nextFull: 'abcdefgh',
      }),
    ).toBe(false);
  });

  it('rejects sudden loss of more than 25% of the assembled body', () => {
    expect(
      shouldRejectAssembledBodyShrink({
        previousFull: 'x'.repeat(100),
        nextFull: 'x'.repeat(70),
      }),
    ).toBe(true);
  });

  it('rejects publishing a sharply truncated assembled body', () => {
    expect(
      shouldRejectAssembledBodyShrink({
        previousFull: 'x'.repeat(100_000),
        nextFull: 'x'.repeat(40_000),
      }),
    ).toBe(true);
    expect(
      shouldRejectAssembledBodyShrink({
        previousFull: 'x'.repeat(100_000),
        nextFull: 'x'.repeat(95_000),
      }),
    ).toBe(false);
  });
});
