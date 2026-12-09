/**
 * @vitest-environment happy-dom
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { createEndNotesWidget } from './chapterEndNotesDom';
import type { ChapterEndNotesStorage } from './chapterEndNotesPlacement';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

function minimalStorage(overrides: Partial<ChapterEndNotesStorage>): ChapterEndNotesStorage {
  return {
    notes: [],
    onEditNote: () => undefined,
    editLabel: 'Edit note',
    notesLabel: 'Notes',
    formatPagesRange: (from, to) => `${from}-${to}`,
    viewMode: 'pages',
    citationStyle: 'brackets',
    showEditAffordance: true,
    ...overrides,
  };
}

describe('createEndNotesWidget showEditAffordance', () => {
  const notes = [{ id: 'note-a', displayNumber: 1, body: 'Marginalia.' }];

  it('includes pencil affordance by default', () => {
    const root = createEndNotesWidget(0, notes, minimalStorage({}));
    expect(root.querySelector('.document-chapter-endnote__edit')).not.toBeNull();
  });

  it('renders the lucide pencil as a classed svg', () => {
    const root = createEndNotesWidget(0, notes, minimalStorage({}));
    const icon = root.querySelector('.document-chapter-endnote__edit svg');
    expect(icon?.getAttribute('class')).toContain('document-chapter-endnote__edit-icon');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  });

  it('renders the lucide chevron in the scroll-mode toggle', () => {
    const root = createEndNotesWidget(0, notes, minimalStorage({ viewMode: 'scroll' }));
    const icon = root.querySelector('.document-chapter-endnotes__toggle svg');
    expect(icon?.getAttribute('class')).toContain('document-chapter-endnotes__chevron');
  });

  it('uses a div root suitable for top-level placement', () => {
    const root = createEndNotesWidget(0, notes, minimalStorage({}));
    expect(root.tagName).toBe('DIV');
    expect(root.getAttribute('contenteditable')).toBe('false');
    expect(root.getAttribute('data-endnotes-pos')).toBe('0');
  });

  it('omits pencil when showEditAffordance is false', () => {
    const root = createEndNotesWidget(0, notes, minimalStorage({ showEditAffordance: false }));
    expect(root.querySelector('.document-chapter-endnote__edit')).toBeNull();
    expect(root.querySelector('.document-chapter-endnote__body')?.textContent).toBe('Marginalia.');
  });
});
