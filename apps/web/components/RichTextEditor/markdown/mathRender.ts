import katex from 'katex';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Render TeX with KaTeX; fall back to escaped plain text on error. */
export function renderLatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode,
      output: 'html',
    });
  } catch {
    // Never return raw latex into HTML sinks (e.g. dangerouslySetInnerHTML).
    return `<span class="katex-error">${escapeHtml(latex)}</span>`;
  }
}

export function mountLatex(dom: HTMLElement, latex: string, displayMode: boolean): void {
  dom.replaceChildren();
  try {
    katex.render(latex, dom, {
      throwOnError: false,
      displayMode,
      output: 'html',
    });
  } catch {
    dom.textContent = latex;
  }
}
