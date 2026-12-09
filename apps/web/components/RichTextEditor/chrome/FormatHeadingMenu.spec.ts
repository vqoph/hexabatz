/**
 * @vitest-environment happy-dom
 */
import { act, createElement, type ComponentProps, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import type { Editor } from '@tiptap/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/i18n/locales/en.json';
import { FormatHeadingMenu } from './FormatHeadingMenu';

function wrapIntl(element: ReactElement) {
  return createElement(
    NextIntlClientProvider,
    { locale: 'en', messages: en } as unknown as ComponentProps<typeof NextIntlClientProvider>,
    element,
  );
}

function createMockEditor(
  isActiveImpl?: (name: string, attrs?: Record<string, unknown>) => boolean,
): Editor {
  const chain = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'run') return () => true;
        return () => chain;
      },
    },
  );

  return {
    isActive: (isActiveImpl ?? (() => false)) as Editor['isActive'],
    chain: () => chain,
    getAttributes: () => ({}),
  } as unknown as Editor;
}

describe('FormatHeadingMenu', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('opens heading levels and clear when caret is in a heading', () => {
    const editor = createMockEditor((name, attrs) => {
      return name === 'heading' && attrs?.level === 2;
    });

    act(() => {
      root.render(wrapIntl(createElement(FormatHeadingMenu, { editor, disabled: false })));
    });

    const trigger = container.querySelector(
      '[data-testid="format-heading-menu"]',
    ) as HTMLButtonElement;
    act(() => {
      trigger.click();
    });

    expect(document.body.querySelector('[data-testid="format-h1"]')).not.toBeNull();
    expect(document.body.querySelector('[data-testid="format-h2"]')).not.toBeNull();
    expect(document.body.querySelector('[data-testid="format-h3"]')).not.toBeNull();
    expect(document.body.querySelector('[data-testid="format-heading-clear"]')).not.toBeNull();
  });

  it('renders the heading menu panel in a portal so overflow ancestors do not clip it', () => {
    const editor = createMockEditor();

    const scrollParent = document.createElement('div');
    scrollParent.style.overflow = 'auto';
    scrollParent.style.width = '320px';
    scrollParent.style.height = '32px';
    document.body.appendChild(scrollParent);

    const mount = document.createElement('div');
    scrollParent.appendChild(mount);
    const localRoot = createRoot(mount);

    act(() => {
      localRoot.render(wrapIntl(createElement(FormatHeadingMenu, { editor, disabled: false })));
    });

    const trigger = mount.querySelector('[data-testid="format-heading-menu"]') as HTMLButtonElement;
    act(() => {
      trigger.click();
    });

    const h1 = document.body.querySelector('[data-testid="format-h1"]');
    expect(h1).not.toBeNull();
    expect(scrollParent.contains(h1)).toBe(false);

    act(() => {
      localRoot.unmount();
    });
    scrollParent.remove();
  });
});
