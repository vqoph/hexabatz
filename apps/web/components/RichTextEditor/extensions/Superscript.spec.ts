import { beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { initialMountedMarkdown, toWireMarkdown } from '../helpers/markdownWire';
import { normalizeMarkdownForCompare } from '../helpers/assertRoundTrip';
import { Superscript } from './Superscript';

function superscriptExtensions() {
  return [StarterKit.configure({ strike: false }), Superscript, Markdown];
}

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('Superscript TipTap parsing', () => {
  it('keeps XXI^ieme^ mark through visual toggle → wire → reload', () => {
    const editor = new Editor({
      extensions: superscriptExtensions(),
      content: 'XXIieme siecle',
      contentType: 'markdown',
    });
    let from = -1;
    let to = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text?.includes('ieme')) {
        const idx = node.text.indexOf('ieme');
        from = pos + idx;
        to = from + 4;
      }
    });
    expect(from).toBeGreaterThan(-1);
    editor.chain().setTextSelection({ from, to }).toggleSuperscript().run();
    const wire = toWireMarkdown(editor.getMarkdown(), 'fr');
    expect(wire).toContain('^ieme^');

    editor.commands.setContent(wire, { contentType: 'markdown' });
    const json = JSON.stringify(editor.getJSON());
    editor.destroy();
    expect(json).toContain('"type":"superscript"');
  });

  it('document open path parses XXI^ieme^ into a mark (no visible carets)', () => {
    const mounted = initialMountedMarkdown('XXI^ieme^ siecle\n');
    const editor = new Editor({
      extensions: superscriptExtensions(),
      content: mounted,
      contentType: 'markdown',
    });
    const json = JSON.stringify(editor.getJSON());
    const text = editor.state.doc.textContent;
    const roundTrip = toWireMarkdown(editor.getMarkdown(), 'fr');
    editor.destroy();

    expect(text).toBe('XXIieme siecle');
    expect(text).not.toContain('^');
    expect(json).toContain('"type":"superscript"');
    expect(json).toContain('"text":"ieme"');
    expect(normalizeMarkdownForCompare(roundTrip)).toBe(
      normalizeMarkdownForCompare('XXI^ieme^ siecle'),
    );
  });

  it('parses accented text before XXI^ieme^ into a superscript mark', () => {
    const line =
      'Autreude se tut pendant au moins 30 seconde sous le regard de ses deux compères encore captivé par le récit, iel repris sa voix habituelle. "On devrait peut-être dormir un peu non ?" autant que tu veux tu ne saura rien, rien du tout  ou presque enfin on ne sait pas XXI^ieme^ siècle lorem  ';

    const editor = new Editor({
      extensions: superscriptExtensions(),
      content: initialMountedMarkdown(`${line}\n`),
      contentType: 'markdown',
    });
    const json = JSON.stringify(editor.getJSON());
    const text = editor.state.doc.textContent;
    const roundTrip = toWireMarkdown(editor.getMarkdown(), 'en');
    editor.destroy();

    expect(text).toContain('XXIieme');
    expect(text).not.toContain('^');
    expect(json).toContain('"type":"superscript"');
    expect(normalizeMarkdownForCompare(roundTrip)).toContain('XXI^ieme^');
  });
});
