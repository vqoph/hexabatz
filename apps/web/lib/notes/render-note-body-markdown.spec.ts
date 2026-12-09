import { beforeAll, describe, expect, it } from 'vitest';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { renderNoteBodyToHtml } from './render-note-body-markdown';

describe('renderNoteBodyToHtml', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('renders bold and italic emphasis', () => {
    expect(renderNoteBodyToHtml('Hello **world** and *more*.')).toBe(
      '<p>Hello <strong>world</strong> and <em>more</em>.</p>',
    );
  });

  it('escapes raw HTML in plain text', () => {
    expect(renderNoteBodyToHtml('A <script>alert(1)</script> B')).toBe(
      '<p>A &lt;script&gt;alert(1)&lt;/script&gt; B</p>',
    );
  });

  it('renders unordered lists', () => {
    const html = renderNoteBodyToHtml('- one\n- **two**');
    expect(html).toBe('<ul><li>one</li><li><strong>two</strong></li></ul>');
  });

  it('renders ordered lists', () => {
    const html = renderNoteBodyToHtml('1. alpha\n2. beta');
    expect(html).toBe('<ol><li>alpha</li><li>beta</li></ol>');
  });

  it('returns empty string for blank input', () => {
    expect(renderNoteBodyToHtml('  \n  ')).toBe('');
  });
});
