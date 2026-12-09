import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { ResolvedDocumentNote } from 'ts-shared';
import type { NoteCitationStyle } from '@/lib/notes';

export type ChapterEndNotesStorage = {
  notes: ResolvedDocumentNote[];
  onEditNote: (noteId: string) => void;
  editLabel: string;
  notesLabel: string;
  formatPagesRange: (from: number, to: number) => string;
  viewMode: string;
  citationStyle: NoteCitationStyle;
  /** When false, endnote rows omit the decorative pencil (public reader). */
  showEditAffordance?: boolean;
};

export type ChapterMarkerSpan = { pos: number; size: number };

export type EndNoteItem = {
  id: string;
  displayNumber: number;
  body: string;
};

export type ChapterContentRange = { start: number; end: number };

export function rangesForChapterMarkers(
  markers: readonly ChapterMarkerSpan[],
  docSize: number,
): ChapterContentRange[] {
  if (docSize <= 0) return [];
  if (markers.length === 0) return [{ start: 0, end: docSize }];

  const ranges: ChapterContentRange[] = [{ start: 0, end: markers[0]!.pos }];
  for (let index = 0; index < markers.length; index += 1) {
    const start = markers[index]!.pos + markers[index]!.size;
    const end = index + 1 < markers.length ? markers[index + 1]!.pos : docSize;
    ranges.push({ start, end });
  }
  return ranges.filter((range) => range.end > range.start);
}

export function notesForRange(
  notes: readonly EndNoteItem[],
  firstLinkPos: ReadonlyMap<string, number>,
  range: ChapterContentRange,
): EndNoteItem[] {
  return notes
    .filter((note) => {
      const pos = firstLinkPos.get(note.id);
      return pos !== undefined && pos >= range.start && pos < range.end;
    })
    .sort((a, b) => a.displayNumber - b.displayNumber);
}

/**
 * Position after the last top-level block fully inside the chapter range.
 * Widgets use `side: -1` so the notes sit in the gap after that block (not
 * inside a textblock, and not leaning onto the next chapter marker).
 */
export function widgetPosForRange(
  blocks: readonly { pos: number; nodeSize: number }[],
  range: ChapterContentRange,
): number | null {
  let last: { pos: number; nodeSize: number } | null = null;
  for (const block of blocks) {
    const end = block.pos + block.nodeSize;
    if (block.pos >= range.start && end <= range.end) {
      last = block;
    }
  }
  if (last === null) return null;
  return last.pos + last.nodeSize;
}

export function citedNotes(notes: readonly ResolvedDocumentNote[]): EndNoteItem[] {
  return notes
    .filter(
      (note): note is ResolvedDocumentNote & { displayNumber: number } =>
        note.isLinked && note.displayNumber !== undefined,
    )
    .map((note) => ({
      id: note.id,
      displayNumber: note.displayNumber,
      body: note.body ?? '',
    }));
}

export function collectMarkers(doc: ProseMirrorNode): ChapterMarkerSpan[] {
  const markers: ChapterMarkerSpan[] = [];
  let pos = 0;
  for (let index = 0; index < doc.childCount; index += 1) {
    const node = doc.child(index);
    if (node.type.name === 'chapterMarker') {
      markers.push({ pos, size: node.nodeSize });
    }
    pos += node.nodeSize;
  }
  return markers;
}

/** Top-level doc children — endnotes hang after a block sibling, not inside a `<p>`. */
export function collectTopLevelBlocks(
  doc: ProseMirrorNode,
): Array<{ pos: number; nodeSize: number }> {
  const blocks: Array<{ pos: number; nodeSize: number }> = [];
  let pos = 0;
  for (let index = 0; index < doc.childCount; index += 1) {
    const node = doc.child(index);
    blocks.push({ pos, nodeSize: node.nodeSize });
    pos += node.nodeSize;
  }
  return blocks;
}

export function collectFirstLinkPos(doc: ProseMirrorNode): Map<string, number> {
  const first = new Map<string, number>();
  doc.descendants((node, pos) => {
    if (!node.isText) return;
    for (const mark of node.marks) {
      if (mark.type.name !== 'link') continue;
      const href = typeof mark.attrs.href === 'string' ? mark.attrs.href : '';
      if (!href.startsWith('note:')) continue;
      const id = href.slice('note:'.length);
      if (!id || first.has(id)) continue;
      first.set(id, pos);
    }
  });
  return first;
}

export function collectChapterEndNotePlacements(
  doc: ProseMirrorNode,
  notes: readonly ResolvedDocumentNote[],
): Array<{ pos: number; notes: EndNoteItem[] }> {
  const items = citedNotes(notes);
  if (items.length === 0) return [];

  const ranges = rangesForChapterMarkers(collectMarkers(doc), doc.content.size);
  const firstLinkPos = collectFirstLinkPos(doc);
  const topLevelBlocks = collectTopLevelBlocks(doc);
  const placements: Array<{ pos: number; notes: EndNoteItem[] }> = [];

  for (const range of ranges) {
    const rangeNotes = notesForRange(items, firstLinkPos, range);
    if (rangeNotes.length === 0) continue;
    const pos = widgetPosForRange(topLevelBlocks, range);
    if (pos === null) continue;
    placements.push({ pos, notes: rangeNotes });
  }
  return placements;
}

export function notesSignature(notes: readonly ResolvedDocumentNote[]): string {
  return citedNotes(notes)
    .map((note) => `${note.id}:${note.displayNumber}:${note.body}`)
    .join('|');
}

export function storageSignature(storage: ChapterEndNotesStorage): string {
  return [
    storage.viewMode,
    storage.citationStyle,
    storage.editLabel,
    storage.notesLabel,
    storage.showEditAffordance === false ? '0' : '1',
    notesSignature(storage.notes),
  ].join('~');
}

/**
 * Widget identity must not include document pos — typing shifts every later
 * offset and would remount the notes block (scroll jump + flash).
 */
export function chapterEndNotesWidgetKey(
  notes: readonly EndNoteItem[],
  viewMode: string,
  citationStyle: string,
  slot: number,
): string {
  return `chapter-endnotes-${viewMode}-${citationStyle}-${slot}-${notes
    .map((note) => `${note.id}:${note.displayNumber}:${note.body}`)
    .join('|')}`;
}

/** Note grouping per chapter slot — stable across position-only mapping. */
export function chapterEndNotesGroupingSignature(
  placements: readonly { notes: readonly EndNoteItem[] }[],
): string {
  return placements.map((item) => item.notes.map((note) => note.id).join(',')).join('/');
}

export function decorationsSignature(
  storage: ChapterEndNotesStorage,
  doc: ProseMirrorNode,
): string {
  const placements = collectChapterEndNotePlacements(doc, storage.notes);
  return `${storageSignature(storage)}|${chapterEndNotesGroupingSignature(placements)}`;
}
