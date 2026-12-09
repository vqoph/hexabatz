/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readNoteCitationStyle,
  writeNoteCitationStyle,
} from '@/lib/document-display/note-citation-style';

const KEYS = ['hexabatz:noteCitationStyle', 'hexabatz:public:noteCitationStyle'] as const;

describe('note-citation-style prefs', () => {
  beforeEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  afterEach(() => {
    for (const key of KEYS) localStorage.removeItem(key);
  });

  it('keeps editor and public note citation style independent', () => {
    writeNoteCitationStyle('parentheses', 'editor');
    writeNoteCitationStyle('brackets', 'public');

    expect(readNoteCitationStyle('editor')).toBe('parentheses');
    expect(readNoteCitationStyle('public')).toBe('brackets');
  });
});
