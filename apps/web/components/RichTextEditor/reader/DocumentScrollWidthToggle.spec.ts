/**
 * @vitest-environment happy-dom
 */
import { createElement, type ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/i18n/locales/en.json';
import { DocumentScrollWidthToggle } from './DocumentScrollWidthToggle';

function renderToggle(scrollWidth: 'comfort' | 'page') {
  return renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale: 'en', messages: en } as unknown as ComponentProps<typeof NextIntlClientProvider>,
      createElement(DocumentScrollWidthToggle, {
        scrollWidth,
        onChange: () => undefined,
      }),
    ),
  );
}

describe('DocumentScrollWidthToggle', () => {
  it('exposes comfort and page width buttons', () => {
    const html = renderToggle('comfort');
    expect(html).toContain('data-testid="document-scroll-width-toggle"');
    expect(html).toContain('data-testid="document-scroll-width-comfort"');
    expect(html).toContain('data-testid="document-scroll-width-page"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-label="Comfort width"');
    expect(html).toContain('aria-label="Page width"');
  });

  it('marks page width active when selected', () => {
    const html = renderToggle('page');
    expect(html).toMatch(
      /data-testid="document-scroll-width-page"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-testid="document-scroll-width-page"/,
    );
  });
});
