/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import type { ResolvedDocumentNote } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { NoteLink } from '../NoteLink';
import {
  ChapterEndNotes,
  chapterEndNotesGroupingSignature,
  chapterEndNotesPluginKey,
  chapterEndNotesWidgetKey,
  notesForRange,
  rangesForChapterMarkers,
  widgetPosForRange,
} from './ChapterEndNotes';
import { decorationsSignature, type ChapterEndNotesStorage } from './chapterEndNotesPlacement';
import { buildDecorations } from './chapterEndNotesWidget';

function endnoteDecorationCount(editor: Editor): number {
  return chapterEndNotesPluginKey.getState(editor.state)?.decorations.find().length ?? 0;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const sampleNote: ResolvedDocumentNote = {
  id: 'n1',
  body: 'Endnote body',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  isLinked: true,
  displayNumber: 1,
  scope: { type: 'document' },
  linkLines: [1],
};

describe('rangesForChapterMarkers', () => {
  it('treats a document with no chapters as one range', () => {
    const ranges = rangesForChapterMarkers([], 40);
    expect(ranges).toHaveLength(1);
    expect(ranges[0]).toEqual({ start: 0, end: 40 });
  });

  it('drops the empty preamble when a chapter starts at the document start', () => {
    const ranges = rangesForChapterMarkers([{ pos: 0, size: 2 }], 20);
    expect(ranges).toEqual([{ start: 2, end: 20 }]);
  });

  it('splits preamble and chapter bodies', () => {
    const ranges = rangesForChapterMarkers(
      [
        { pos: 10, size: 2 },
        { pos: 30, size: 2 },
      ],
      50,
    );
    expect(ranges).toEqual([
      { start: 0, end: 10 },
      { start: 12, end: 30 },
      { start: 32, end: 50 },
    ]);
  });
});

describe('notesForRange', () => {
  const notes = [
    { id: 'a', displayNumber: 2, body: 'second' },
    { id: 'b', displayNumber: 1, body: 'first' },
    { id: 'c', displayNumber: 1, body: 'other chapter' },
  ];
  const firstLinkPos = new Map([
    ['a', 15],
    ['b', 14],
    ['c', 40],
  ]);

  it('returns notes cited in the range, sorted by number', () => {
    expect(
      notesForRange(notes, firstLinkPos, { start: 12, end: 30 }).map((note) => note.id),
    ).toEqual(['b', 'a']);
  });

  it('keeps a note cited in chapter 2 in chapter 2', () => {
    expect(notesForRange(notes, firstLinkPos, { start: 32, end: 50 })[0]?.id).toBe('c');
  });

  it('omits notes that are not cited in the range', () => {
    expect(notesForRange(notes, firstLinkPos, { start: 0, end: 10 })).toHaveLength(0);
  });
});

describe('widgetPosForRange', () => {
  it('places the widget after the last top-level block', () => {
    expect(widgetPosForRange([{ pos: 12, nodeSize: 10 }], { start: 12, end: 30 })).toBe(22);
  });

  it('uses the last top-level block that fits in the chapter range', () => {
    expect(
      widgetPosForRange(
        [
          { pos: 0, nodeSize: 8 },
          { pos: 12, nodeSize: 6 },
          { pos: 32, nodeSize: 4 },
        ],
        { start: 12, end: 30 },
      ),
    ).toBe(18);
  });

  it('returns null when the chapter has no block', () => {
    expect(widgetPosForRange([{ pos: 0, nodeSize: 8 }], { start: 12, end: 30 })).toBeNull();
  });
});

describe('chapter endnotes widget identity', () => {
  const notes = [{ id: 'note-a', displayNumber: 1, body: 'Harbor dues.' }];

  it('does not include a document offset in the widget key', () => {
    expect(chapterEndNotesWidgetKey(notes, 'scroll', 'brackets', 0)).toBe(
      'chapter-endnotes-scroll-brackets-0-note-a:1:Harbor dues.',
    );
  });

  it('keeps grouping signatures stable when only positions would have shifted', () => {
    expect(chapterEndNotesGroupingSignature([{ notes }])).toBe('note-a');
    expect(
      chapterEndNotesGroupingSignature([
        { notes },
        { notes: [{ id: 'note-b', displayNumber: 2, body: 'Later.' }] },
      ]),
    ).toBe('note-a/note-b');
  });

  it('changes widget keys when view mode changes (scroll fold vs pages)', () => {
    expect(chapterEndNotesWidgetKey(notes, 'scroll', 'brackets', 0)).not.toBe(
      chapterEndNotesWidgetKey(notes, 'pages', 'brackets', 0),
    );
  });
});

describe('ChapterEndNotes top-level widget placement', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
    document.body.replaceChildren();
  });

  it('renders the endnotes widget outside the last paragraph and keeps caret in the textblock', () => {
    const host = document.createElement('div');
    document.body.append(host);

    editor = new Editor({
      element: host,
      extensions: [
        StarterKit.configure({ link: false, gapcursor: false }),
        NoteLink.configure({
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
        }),
        ChapterEndNotes,
        Markdown,
      ],
      content: 'Hello [1](note:n1).\n\n',
      contentType: 'markdown',
    });

    Object.assign(editor.storage.chapterEndNotes, { notes: [sampleNote] });
    const storage = editor.storage.chapterEndNotes as ChapterEndNotesStorage;
    const decorations = buildDecorations(editor.state.doc, storage);
    expect(decorations.find()).toHaveLength(1);

    const seed = editor.state.tr.setMeta(chapterEndNotesPluginKey, {
      decorations,
      signature: decorationsSignature(storage, editor.state.doc),
    });
    seed.setMeta('addToHistory', false);
    editor.view.dispatch(seed);

    const widget = editor.view.dom.querySelector('[data-testid="chapter-endnotes"]');
    expect(widget).not.toBeNull();
    expect(widget?.tagName).toBe('DIV');
    expect(widget?.parentElement?.tagName).not.toBe('P');
    expect(widget?.parentElement?.classList.contains('ProseMirror')).toBe(true);

    const lastTextblockEnd = editor.state.doc.content.size - 1;
    editor.commands.setTextSelection(lastTextblockEnd);
    const { $from } = editor.state.selection;
    expect($from.parent.isTextblock).toBe(true);
    expect($from.parent.type.name).toBe('paragraph');
    expect($from.parentOffset).toBe($from.parent.content.size);
  });
});

describe('ChapterEndNotes after setContent (remote rehydrate)', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('rebuilds endnote decorations after a full-document setContent', async () => {
    const host = document.createElement('div');
    const canvas = document.createElement('div');
    canvas.className = 'document-page-canvas';
    canvas.setAttribute('data-view-mode', 'scroll');
    const shell = document.createElement('div');
    shell.className = 'document-tiptap-shell';
    shell.setAttribute('data-view-mode', 'scroll');
    shell.setAttribute('data-note-citation-style', 'brackets');
    shell.append(host);
    canvas.append(shell);
    document.body.append(canvas);

    const markdown = 'Hello [1](note:n1).\n\n';
    editor = new Editor({
      element: host,
      extensions: [
        StarterKit.configure({ link: false }),
        NoteLink.configure({
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
        }),
        ChapterEndNotes,
        Markdown,
      ],
      content: markdown,
      contentType: 'markdown',
    });

    const hrefs: string[] = [];
    editor.state.doc.descendants((node) => {
      if (!node.isText) return;
      for (const mark of node.marks) {
        if (mark.type.name === 'link' && typeof mark.attrs.href === 'string') {
          hrefs.push(mark.attrs.href);
        }
      }
    });
    expect(hrefs).toContain('note:n1');

    expect(editor.view.dom.isConnected).toBe(true);

    Object.assign(editor.storage.chapterEndNotes, { notes: [sampleNote] });
    const storage = editor.storage.chapterEndNotes as ChapterEndNotesStorage;
    const signature = decorationsSignature(storage, editor.state.doc);
    const decorations = buildDecorations(editor.state.doc, storage);
    expect(decorations.find().length).toBeGreaterThan(0);
    const seed = editor.state.tr.setMeta(chapterEndNotesPluginKey, { decorations, signature });
    seed.setMeta('addToHistory', false);
    editor.view.dispatch(seed);
    expect(endnoteDecorationCount(editor)).toBeGreaterThan(0);
    expect(chapterEndNotesPluginKey.getState(editor.state)?.signature).toBe(signature);

    editor.commands.setContent('Hello updated [1](note:n1).\n\n', {
      contentType: 'markdown',
      emitUpdate: false,
    });

    await wait(250);
    expect(endnoteDecorationCount(editor)).toBeGreaterThan(0);
  });
});

describe('ChapterEndNotes setChapterEndNotes frame callback', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('does not throw when the editor is destroyed before the scheduled frame runs', () => {
    const host = document.createElement('div');
    const canvas = document.createElement('div');
    canvas.className = 'document-page-canvas';
    canvas.append(host);
    document.body.append(canvas);

    editor = new Editor({
      element: host,
      extensions: [
        StarterKit.configure({ link: false }),
        NoteLink.configure({
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
        }),
        ChapterEndNotes,
        Markdown,
      ],
      content: 'Hello [1](note:n1).\n\n',
      contentType: 'markdown',
    });

    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    vi.stubGlobal('requestAnimationFrame', window.requestAnimationFrame);

    const applied = editor.commands.setChapterEndNotes({ notes: [sampleNote] });
    expect(applied).toBe(true);
    expect(frames.length).toBeGreaterThan(0);

    editor.destroy();

    expect(() => {
      for (const frame of frames) frame(0);
    }).not.toThrow();
  });
});
