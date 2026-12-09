/**
 * @vitest-environment happy-dom
 */
import { createElement, type ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/i18n/locales/en.json';
import { DocumentReaderLayoutToggle, readerLayoutChoice } from './DocumentReaderLayoutToggle';

function renderToggle(viewMode: 'scroll' | 'pages', pagesLayout: 'single' | 'facing') {
  return renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale: 'en', messages: en } as unknown as ComponentProps<typeof NextIntlClientProvider>,
      createElement(DocumentReaderLayoutToggle, {
        viewMode,
        pagesLayout,
        onChange: () => undefined,
      }),
    ),
  );
}

describe('DocumentReaderLayoutToggle', () => {
  it('exposes three layout buttons with uniform active styling', () => {
    const html = renderToggle('pages', 'single');
    expect(html).toContain('data-testid="document-reader-layout-toggle"');
    expect(html).toContain('data-testid="document-view-scroll"');
    expect(html).toContain('data-testid="document-view-pages"');
    expect(html).toContain('data-testid="document-pages-layout-facing"');
    expect(html).toMatch(
      /data-testid="document-view-pages"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-testid="document-view-pages"/,
    );
    // Display-only buttons keep muted idle styling via aria-[pressed=false] utilities.
    expect(html).toContain('aria-[pressed=false]:text-icon-muted');
  });

  it('keeps reader muted classes on display-only buttons when scroll is active', () => {
    const html = renderToggle('scroll', 'single');
    expect(html).toMatch(
      /data-testid="document-view-scroll"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-testid="document-view-scroll"/,
    );
    expect(html).toContain('aria-[pressed=false]:text-icon-muted');
  });

  it('maps scroll and pages layouts via readerLayoutChoice', () => {
    expect(readerLayoutChoice('scroll', 'single')).toBe('scroll');
    expect(readerLayoutChoice('scroll', 'facing')).toBe('scroll');
    expect(readerLayoutChoice('pages', 'single')).toBe('pages-single');
    expect(readerLayoutChoice('pages', 'facing')).toBe('pages-facing');
  });
});
