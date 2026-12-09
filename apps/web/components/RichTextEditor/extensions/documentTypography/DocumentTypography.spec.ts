import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { requireHexabatzCoreWasm, type TypographyLocale } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { NoteLink } from '../NoteLink';
import { DocumentTypography } from './DocumentTypography';

function typographyEditor(locale: TypographyLocale, content: string): Editor {
  return new Editor({
    extensions: [
      StarterKit.configure({ link: false }),
      NoteLink.configure({
        openOnClick: false,
        autolink: false,
        linkOnPaste: false,
      }),
      DocumentTypography.configure({ locale }),
      Markdown,
    ],
    content,
    contentType: 'markdown',
  });
}

describe('DocumentTypography', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
  });

  it('applies French guillemets visually and strips them from the wire', () => {
    editor = typographyEditor('fr', 'Elle demanda "Vraiment?"');

    editor.commands.applyDocumentTypography();

    const visual = editor.getText();
    expect(visual).toContain('\u00AB');
    expect(visual).toContain('\u202F');

    const wire = requireHexabatzCoreWasm().stripTypographyToWire(editor.getMarkdown());
    expect(wire).not.toMatch(/[\u00A0\u202F\u00AB\u00BB\u201C\u201D]/);
    expect(wire).toContain('"Vraiment');
  });

  it('does not insert spaces inside a note href', () => {
    editor = typographyEditor('fr', 'See [1](note:abc) now?');
    editor.commands.applyDocumentTypography();

    const markdown = editor.getMarkdown();
    expect(markdown).toContain('(note:abc)');

    const wire = requireHexabatzCoreWasm().stripTypographyToWire(markdown);
    expect(wire.includes('now ?') || wire.includes('now?')).toBe(true);
  });

  it('keeps the caret near a typed quote after French guillemet rewrite', () => {
    editor = typographyEditor('fr', 'Avant "milieu apres encore plus de texte');

    const quoteOffset = 'Avant "'.length;
    const caretBefore = 1 + quoteOffset;
    editor.commands.setTextSelection(caretBefore);
    expect(editor.state.selection.anchor).toBe(caretBefore);

    editor.commands.applyDocumentTypography();

    const { anchor } = editor.state.selection;
    const docEnd = editor.state.doc.content.size;
    const visual = editor.getText();

    expect(visual).toContain('\u00AB');
    expect(anchor).toBeLessThan(docEnd - 5);
    expect(Math.abs(anchor - caretBefore)).toBeLessThanOrEqual(3);
  });

  it('keeps the caret near a typed quote after English curly-quote rewrite', () => {
    editor = typographyEditor('en', 'Before "middle and more text after');

    const caretBefore = 1 + 'Before "'.length;
    editor.commands.setTextSelection(caretBefore);
    editor.commands.applyDocumentTypography();

    const { anchor } = editor.state.selection;
    const docEnd = editor.state.doc.content.size;
    expect(editor.getText()).toContain('\u201C');
    expect(anchor).toBeLessThan(docEnd - 5);
    expect(Math.abs(anchor - caretBefore)).toBeLessThanOrEqual(2);
  });
});
