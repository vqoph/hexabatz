import type { EditorView } from '@tiptap/pm/view';
import type { PaginationBreak } from 'ts-shared';
import { readEndnotesPos } from '@/lib/document-layout/chapter-endnotes-fold';
import type { ChapterEndNotesStorage } from './chapterEndNotesPlacement';
import { pageFlowPluginKey } from '../pageFlow/pageFlowContext';
import {
  CHAPTER_ENDNOTES_ATTR,
  PAGE_FLOW_ATTR,
  createPageFlowSpacer,
} from '../pageFlow/pageFlowMeasure';

const DEFAULT_PAGE_GAP_PX = 24;
/** Tolerance when matching a page-break offset to a measured note top. */
const NOTE_TOP_EPSILON_PX = 0.5;

/** Folio range for an endnotes widget in pagination breaks (1-based pages). */
export function endnotesPageRange(
  breaks: readonly PaginationBreak[],
  widgetPos: number,
): { from: number; to: number } | null {
  let first: number | null = null;
  let last: number | null = null;
  for (let index = 0; index < breaks.length; index += 1) {
    const item = breaks[index]!;
    if (item.kind !== 'endnotes' || item.pos !== widgetPos) continue;
    if (first === null) first = index;
    last = index;
  }
  if (first === null || last === null) return null;
  return { from: first + 2, to: last + 2 };
}

function formatEndnotesLabel(
  storage: ChapterEndNotesStorage,
  range: { from: number; to: number } | null,
): string {
  if (!range) return storage.notesLabel;
  return storage.formatPagesRange(range.from, range.to);
}

function readPageTransitionPx(view: EditorView): number {
  const canvas = view.dom.closest('.document-page-canvas');
  if (!(canvas instanceof HTMLElement)) return 0;
  const styles = getComputedStyle(canvas);
  const contentHeightPx = Number.parseFloat(styles.getPropertyValue('--page-content-height'));
  const pageHeightPx = Number.parseFloat(styles.getPropertyValue('--page-height'));
  const gapPx = Number.parseFloat(styles.getPropertyValue('--page-gap'));
  if (!(contentHeightPx > 0) || !(pageHeightPx > 0)) return 0;
  return Math.max(0, pageHeightPx + (gapPx || DEFAULT_PAGE_GAP_PX) - contentHeightPx);
}

function syncFolioLabel(
  root: HTMLElement,
  storage: ChapterEndNotesStorage,
  range: { from: number; to: number } | null,
): void {
  const scrollLabel = root.querySelector('.document-chapter-endnotes__scroll-label');
  if (scrollLabel instanceof HTMLElement) {
    scrollLabel.textContent = formatEndnotesLabel(storage, range);
  }
}

/**
 * Insert a transparent spacer in the notes list at every page break that falls
 * inside this widget (pages mode), so rows land on the right sheet.
 */
function insertSheetSpacers(
  root: HTMLElement,
  list: HTMLElement,
  splitEntries: readonly PaginationBreak[],
  pageTransitionPx: number,
): void {
  const notes = Array.from(list.querySelectorAll<HTMLElement>('.document-chapter-endnote'));
  if (notes.length === 0) return;

  // Measure every row before inserting anything: spacers shift later rows.
  const rootTop = root.getBoundingClientRect().top;
  const noteTops = notes.map((note) => note.getBoundingClientRect().top - rootTop);

  for (const entry of splitEntries) {
    const offsetPx = entry.offsetInBoxPx ?? 0;
    const anchorIndex = noteTops.findIndex((top) => offsetPx <= top + NOTE_TOP_EPSILON_PX);
    const spacer = createPageFlowSpacer((entry.trailingSpacePx ?? 0) + pageTransitionPx);
    if (anchorIndex === -1) list.append(spacer);
    else notes[anchorIndex]!.before(spacer);
  }
}

/** Sheet gaps inside the notes list + scroll-mode folio range chip. */
export function applyEndNoteChrome(view: EditorView, storage: ChapterEndNotesStorage): void {
  const flow = pageFlowPluginKey.getState(view.state);
  const pageTransitionPx = readPageTransitionPx(view);
  const pagesMode = storage.viewMode === 'pages';

  view.dom.querySelectorAll<HTMLElement>(`[${CHAPTER_ENDNOTES_ATTR}]`).forEach((root) => {
    const widgetPos = readEndnotesPos(root);
    const range = flow && widgetPos !== null ? endnotesPageRange(flow.breaks, widgetPos) : null;
    syncFolioLabel(root, storage, range);

    const list = root.querySelector('.document-chapter-endnotes__list');
    if (!(list instanceof HTMLElement)) return;
    list.querySelectorAll(`[${PAGE_FLOW_ATTR}]`).forEach((el) => el.remove());
    if (!pagesMode || !flow || widgetPos === null) return;

    const splitEntries = flow.breaks
      .filter((item) => item.kind === 'endnotes' && item.pos === widgetPos)
      .sort((a, b) => (a.offsetInBoxPx ?? 0) - (b.offsetInBoxPx ?? 0));
    if (splitEntries.length === 0) return;

    insertSheetSpacers(root, list, splitEntries, pageTransitionPx);
  });
}
