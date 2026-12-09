import { ChevronDown, Pencil, createElement } from 'lucide';
import { formatNoteCitationDisplay } from '@/lib/notes';
import { renderNoteBodyToHtml } from '@/lib/notes/render-note-body-markdown';
import {
  CHAPTER_ENDNOTES_TOGGLE_ATTR,
  DOCUMENT_INTERACTIVE_ATTR,
} from '../../helpers/documentInteractive';
import {
  applyCollapsedAttr,
  expandedEndnotePositions,
  notifyEndnotesFold,
} from '@/lib/document-layout/chapter-endnotes-fold';
import type { ChapterEndNotesStorage, EndNoteItem } from './chapterEndNotesPlacement';
import { CHAPTER_ENDNOTES_ATTR } from '../pageFlow/pageFlowMeasure';

function createToggle(
  root: HTMLElement,
  placementPos: number,
  noteCount: number,
  collapsed: boolean,
  storage: ChapterEndNotesStorage,
): HTMLButtonElement {
  const label = `${storage.notesLabel} (${noteCount})`;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'document-chapter-endnotes__toggle';
  toggle.setAttribute(DOCUMENT_INTERACTIVE_ATTR, '');
  toggle.setAttribute(CHAPTER_ENDNOTES_TOGGLE_ATTR, '');
  toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  toggle.setAttribute('aria-label', label);
  toggle.setAttribute('data-testid', 'chapter-endnotes-toggle');

  const labelEl = document.createElement('span');
  labelEl.className = 'document-chapter-endnotes__toggle-label';
  labelEl.textContent = label;
  toggle.append(
    createElement(ChevronDown, {
      class: 'document-chapter-endnotes__chevron',
      'aria-hidden': 'true',
    }),
    labelEl,
  );

  toggle.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    // Fold state can also change from outside (expand/collapse all), so read the DOM.
    const nextCollapsed = root.getAttribute('data-collapsed') !== 'true';
    if (nextCollapsed) expandedEndnotePositions.delete(placementPos);
    else expandedEndnotePositions.add(placementPos);
    applyCollapsedAttr(root, nextCollapsed);
    notifyEndnotesFold(root);
  });
  return toggle;
}

function createNoteRow(note: EndNoteItem, storage: ChapterEndNotesStorage): HTMLButtonElement {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'document-chapter-endnote';
  row.setAttribute(DOCUMENT_INTERACTIVE_ATTR, '');
  row.setAttribute('role', 'listitem');
  row.setAttribute('aria-label', storage.editLabel);
  row.setAttribute('data-chapter-endnote-id', note.id);
  row.setAttribute('data-testid', `chapter-endnote-${note.id}`);
  row.id = `document-endnote-${note.id}`;
  row.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    storage.onEditNote(note.id);
  });

  const mark = document.createElement('span');
  mark.className = 'document-chapter-endnote__mark';
  mark.textContent = formatNoteCitationDisplay(note.displayNumber, storage.citationStyle);

  const body = document.createElement('div');
  body.className = 'document-chapter-endnote__body';
  const trimmed = note.body.trim();
  if (trimmed.length > 0) {
    body.innerHTML = renderNoteBodyToHtml(trimmed);
  }

  row.append(mark, body);
  if (storage.showEditAffordance !== false) {
    const edit = document.createElement('span');
    edit.className = 'document-chapter-endnote__edit';
    edit.setAttribute('aria-hidden', 'true');
    edit.append(
      createElement(Pencil, {
        class: 'document-chapter-endnote__edit-icon',
        'aria-hidden': 'true',
      }),
    );
    row.append(edit);
  }
  return row;
}

export function createEndNotesWidget(
  placementPos: number,
  notes: readonly EndNoteItem[],
  storage: ChapterEndNotesStorage,
): HTMLElement {
  const scrollMode = storage.viewMode === 'scroll';
  const collapsed = scrollMode && !expandedEndnotePositions.has(placementPos);

  // Top-level sibling of chapter blocks — `<div>` is safe (no contenteditable hoist out of `<p>`).
  const root = document.createElement('div');
  root.className = 'document-chapter-endnotes';
  root.setAttribute(CHAPTER_ENDNOTES_ATTR, '');
  root.setAttribute('data-endnotes-pos', String(placementPos));
  root.setAttribute('data-testid', 'chapter-endnotes');
  root.setAttribute('contenteditable', 'false');
  root.setAttribute('data-collapsed', collapsed ? 'true' : 'false');

  // Shared CSS `display:block` places notes below the last text line in both modes.
  // Pages: sheet spacers need normal block flow. Scroll: foldable header only.
  root.style.width = '100%';
  if (scrollMode) {
    // Foldable header; pages always show the full list.
    root.append(createToggle(root, placementPos, notes.length, collapsed, storage));
  }

  const scroll = document.createElement('div');
  scroll.className = 'document-chapter-endnotes__scroll';
  scroll.setAttribute('data-testid', 'chapter-endnotes-scroll');
  const scrollLabel = document.createElement('span');
  scrollLabel.className = 'document-chapter-endnotes__scroll-label';
  scrollLabel.textContent = storage.notesLabel;
  scroll.append(scrollLabel);

  const list = document.createElement('div');
  list.className = 'document-chapter-endnotes__list';
  list.setAttribute('role', 'list');
  list.append(...notes.map((note) => createNoteRow(note, storage)));

  root.append(scroll, list);
  return root;
}
