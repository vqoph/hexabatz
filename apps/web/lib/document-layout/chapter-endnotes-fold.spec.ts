/**
 * @vitest-environment happy-dom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expandChapterEndnotesForNote, expandedEndnotePositions } from './chapter-endnotes-fold';

function buildCollapsedEndnotesDom(noteId: string, pos = 12) {
  const dom = document.createElement('div');
  const root = document.createElement('div');
  root.setAttribute('data-chapter-endnotes', '');
  root.setAttribute('data-endnotes-pos', String(pos));
  root.setAttribute('data-collapsed', 'true');

  const toggle = document.createElement('button');
  toggle.className = 'document-chapter-endnotes__toggle';
  toggle.setAttribute('aria-expanded', 'false');
  root.append(toggle);

  const list = document.createElement('div');
  list.className = 'document-chapter-endnotes__list';
  const endnote = document.createElement('button');
  endnote.setAttribute('data-chapter-endnote-id', noteId);
  endnote.scrollIntoView = vi.fn();
  list.append(endnote);
  root.append(list);
  dom.append(root);

  return { dom, root, toggle, endnote };
}

describe('expandChapterEndnotesForNote', () => {
  afterEach(() => {
    expandedEndnotePositions.clear();
  });

  it('returns false when endnote is missing', () => {
    const view = { dom: document.createElement('div') } as unknown as Parameters<
      typeof expandChapterEndnotesForNote
    >[0];
    expect(expandChapterEndnotesForNote(view, 'missing')).toBe(false);
  });

  it('expands a collapsed scroll-mode group containing the note', () => {
    const { dom, root, toggle } = buildCollapsedEndnotesDom('note-a', 42);
    const view = { dom } as unknown as Parameters<typeof expandChapterEndnotesForNote>[0];

    expect(expandChapterEndnotesForNote(view, 'note-a')).toBe(true);
    expect(root.getAttribute('data-collapsed')).toBe('false');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(expandedEndnotePositions.has(42)).toBe(true);
  });

  it('is a no-op when the group is already open', () => {
    const { dom, root } = buildCollapsedEndnotesDom('note-a', 7);
    root.setAttribute('data-collapsed', 'false');
    const view = { dom } as unknown as Parameters<typeof expandChapterEndnotesForNote>[0];

    expect(expandChapterEndnotesForNote(view, 'note-a')).toBe(true);
    expect(expandedEndnotePositions.has(7)).toBe(false);
  });
});
