import { afterEach, describe, expect, it, vi } from 'vitest';
import katex from 'katex';
import { renderLatexHtml } from './mathRender';

describe('renderLatexHtml', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('escapes HTML when KaTeX throws (XSS regression)', () => {
    vi.spyOn(katex, 'renderToString').mockImplementation(() => {
      throw new Error('forced katex failure');
    });

    const payload = '<img src=x onerror=alert(1)>';
    const html = renderLatexHtml(payload, false);

    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('class="katex-error"');
  });

  it('does not leak raw tags from deep-brace crash style input', () => {
    const deepBraces = `${'{'.repeat(200)}<img src=x>${'}'.repeat(200)}`;
    const html = renderLatexHtml(deepBraces, false);

    expect(html).not.toContain('<img');
  });
});
