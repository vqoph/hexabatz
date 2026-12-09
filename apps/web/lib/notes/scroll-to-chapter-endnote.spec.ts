/**
 * @vitest-environment happy-dom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expandedEndnotePositions } from '@/lib/document-layout/chapter-endnotes-fold';
import { flashScrollToChapterEndnote } from './scroll-to-chapter-endnote';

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

  return { dom, root, endnote };
}

describe('flashScrollToChapterEndnote', () => {
  afterEach(() => {
    expandedEndnotePositions.clear();
  });

  it('returns false when endnote row is missing', () => {
    const dom = document.createElement('div');
    const view = { dom } as unknown as Parameters<typeof flashScrollToChapterEndnote>[0];
    expect(flashScrollToChapterEndnote(view, 'missing-id')).toBe(false);
  });

  it('scrolls and flashes when endnote row exists', () => {
    const dom = document.createElement('div');
    const endnote = document.createElement('button');
    endnote.setAttribute('data-chapter-endnote-id', 'note-a');
    endnote.scrollIntoView = () => undefined;
    dom.append(endnote);

    const view = { dom } as unknown as Parameters<typeof flashScrollToChapterEndnote>[0];
    expect(flashScrollToChapterEndnote(view, 'note-a')).toBe(true);
    expect(endnote.classList.contains('document-chapter-endnote--flash')).toBe(true);
  });

  it('opens a collapsed endnotes dropdown before scrolling', () => {
    const { dom, root, endnote } = buildCollapsedEndnotesDom('note-b', 99);
    const view = { dom } as unknown as Parameters<typeof flashScrollToChapterEndnote>[0];

    expect(flashScrollToChapterEndnote(view, 'note-b')).toBe(true);
    expect(root.getAttribute('data-collapsed')).toBe('false');
    expect(endnote.classList.contains('document-chapter-endnote--flash')).toBe(true);
    expect(endnote.scrollIntoView).toHaveBeenCalled();
    expect(expandedEndnotePositions.has(99)).toBe(true);
  });
});
