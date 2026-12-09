import { describe, expect, it } from 'vitest';
import { documentFindShortcutAction } from './documentFindShortcuts';

function keyEvent(
  partial: Partial<
    Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>
  >,
): Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'> {
  return {
    key: 'a',
    code: 'KeyA',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...partial,
  };
}

describe('documentFindShortcutAction', () => {
  it('opens find on Ctrl/Cmd+F even when focus would be outside the editor wrapper', () => {
    expect(documentFindShortcutAction(keyEvent({ key: 'f', code: 'KeyF', ctrlKey: true }))).toBe(
      'find',
    );
    expect(documentFindShortcutAction(keyEvent({ key: 'f', code: 'KeyF', metaKey: true }))).toBe(
      'find',
    );
  });

  it('opens replace on Ctrl/Cmd+H when allowed', () => {
    expect(documentFindShortcutAction(keyEvent({ key: 'h', code: 'KeyH', ctrlKey: true }))).toBe(
      'replace',
    );
    expect(
      documentFindShortcutAction(keyEvent({ key: 'h', code: 'KeyH', metaKey: true }), {
        allowReplace: false,
      }),
    ).toBe(null);
  });

  it('matches physical KeyF under Caps Lock / shifted letter key values', () => {
    expect(documentFindShortcutAction(keyEvent({ key: 'F', code: 'KeyF', metaKey: true }))).toBe(
      'find',
    );
  });

  it('ignores unmodified F and Alt-modified chords', () => {
    expect(documentFindShortcutAction(keyEvent({ key: 'f', code: 'KeyF' }))).toBe(null);
    expect(
      documentFindShortcutAction(keyEvent({ key: 'f', code: 'KeyF', ctrlKey: true, altKey: true })),
    ).toBe(null);
  });
});
