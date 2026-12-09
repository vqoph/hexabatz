/**
 * @vitest-environment happy-dom
 *
 * createNote renumbers note links after the caret. The edit window must patch the
 * labels inside TipTap instead of calling setContent, which resets caret and scroll.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import {
  isNoteLinkHref,
  isSafeEditorLinkHref,
  SAFE_LINK_PROTOCOLS,
} from '@/lib/editor/safe-editor-link';
import { NoteLink } from '../extensions/NoteLink';
import { applyNoteLinkLabels, isNoteLabelOnlyChange } from './noteLinkLabelPatch';

function createNoteLinkEditor(markdown: string): Editor {
  const host = document.createElement('div');
  document.body.append(host);
  return new Editor({
    element: host,
    extensions: [
      StarterKit.configure({ link: false }),
      Markdown,
      NoteLink.configure({
        openOnClick: false,
        autolink: false,
        linkOnPaste: false,
        protocols: [...SAFE_LINK_PROTOCOLS],
        isAllowedUri: (url, ctx) => {
          if (!isSafeEditorLinkHref(url)) return false;
          if (!isNoteLinkHref(url)) return false;
          return ctx.defaultValidate(url);
        },
        validate: (url) => {
          if (!isSafeEditorLinkHref(url)) return false;
          return isNoteLinkHref(url);
        },
      }),
    ],
    content: markdown,
    contentType: 'markdown',
  });
}

describe('noteLinkLabelPatch', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
    document.body.replaceChildren();
  });

  it('detects label-only renumbers', () => {
    const before = 'A [1](note:a) B [2](note:b).';
    expect(isNoteLabelOnlyChange(before, 'A [1](note:a) B [3](note:b).')).toBe(true);
    expect(isNoteLabelOnlyChange(before, before)).toBe(false);
    expect(isNoteLabelOnlyChange(before, 'A [1](note:a) C [2](note:b).')).toBe(false);
  });

  it('renumbers labels in place and keeps the selection', () => {
    editor = createNoteLinkEditor('First [1](note:a) middle [2](note:b) end.');
    const caret = editor.state.doc.content.size - 3;
    editor.commands.setTextSelection(caret);
    let updates = 0;
    editor.on('update', () => {
      updates += 1;
    });

    const patched = applyNoteLinkLabels(editor, 'First [1](note:a) middle [3](note:b) end.');

    expect(patched).toBe(true);
    expect(editor.getText()).toContain('3');
    expect(editor.getText()).not.toContain('2');
    expect(editor.state.selection.from).toBe(caret);
    expect(updates).toBe(0);
  });

  it('refuses to patch when the editor links do not match the mounted slice', () => {
    editor = createNoteLinkEditor('Only [1](note:a) here.');
    const before = editor.state.doc;

    expect(applyNoteLinkLabels(editor, 'Only [1](note:a) and [2](note:b).')).toBe(false);
    expect(editor.state.doc).toBe(before);
  });
});
