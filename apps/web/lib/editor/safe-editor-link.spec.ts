/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it } from 'vitest';
import {
  documentEndnoteLinkHash,
  noteIdFromDocumentEndnoteHash,
  noteIdFromNoteLinkAnchor,
  noteIdFromNoteLinkElement,
} from './safe-editor-link';

describe('documentEndnoteLinkHash', () => {
  it('uses a fragment id instead of the note: scheme', () => {
    expect(documentEndnoteLinkHash('abc-123')).toBe('#document-endnote-abc-123');
    expect(documentEndnoteLinkHash('abc-123').startsWith('note:')).toBe(false);
  });
});

describe('noteIdFromNoteLinkElement', () => {
  it('reads data-note-id on span citations', () => {
    const span = document.createElement('span');
    span.setAttribute('data-note-id', 'span-note');
    span.setAttribute('data-note-link', '');
    expect(noteIdFromNoteLinkElement(span)).toBe('span-note');
  });
});

describe('noteIdFromNoteLinkAnchor', () => {
  it('reads data-note-id first', () => {
    const anchor = document.createElement('a');
    anchor.setAttribute('data-note-id', 'from-data');
    anchor.setAttribute('href', '#document-endnote-other');
    expect(noteIdFromNoteLinkAnchor(anchor)).toBe('from-data');
  });

  it('falls back to document endnote hash href', () => {
    const anchor = document.createElement('a');
    anchor.setAttribute('href', documentEndnoteLinkHash('note-a'));
    expect(noteIdFromNoteLinkAnchor(anchor)).toBe('note-a');
  });

  it('still accepts wire note: href in the DOM', () => {
    const anchor = document.createElement('a');
    anchor.setAttribute('href', 'note:legacy-id');
    expect(noteIdFromNoteLinkAnchor(anchor)).toBe('legacy-id');
  });
});

describe('noteIdFromDocumentEndnoteHash', () => {
  it('parses hash href', () => {
    expect(noteIdFromDocumentEndnoteHash('#document-endnote-x')).toBe('x');
  });
});
