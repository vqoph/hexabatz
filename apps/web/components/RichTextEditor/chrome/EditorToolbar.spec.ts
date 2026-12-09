/**
 * @vitest-environment happy-dom
 */
import { act, createElement, type ComponentProps, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, expect, it, afterEach, beforeEach, beforeAll } from 'vitest';
import type { Editor } from '@tiptap/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/i18n/locales/en.json';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { EditorToolbar } from './EditorToolbar';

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

describe('EditorToolbar editorAddons', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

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

  function renderToolbar(
    editorAddons: { math: boolean },
    options: { collapseGroups?: boolean } = {},
  ) {
    act(() => {
      root.render(
        wrapIntl(
          createElement(EditorToolbar, {
            editor: createMockEditor(),
            mode: 'visual',
            editorAddons,
            collapseGroups: options.collapseGroups,
            onInsertChapter: () => undefined,
            onInsertNote: () => undefined,
          }),
        ),
      );
    });
  }

  it('omits math controls when math addon is off', () => {
    renderToolbar({ math: false });
    expect(container.querySelector('[data-testid="format-math-inline"]')).toBeNull();
    expect(container.querySelector('[data-testid="format-math-block"]')).toBeNull();
    expect(container.querySelector('[data-testid="format-toolbar-group-math"]')).toBeNull();
  });

  it('shows math controls when math addon is on', () => {
    renderToolbar({ math: true });
    expect(container.querySelector('[data-testid="format-math-inline"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="format-math-block"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="format-toolbar-group-math"]')).not.toBeNull();
  });

  it('keeps style group collapsed to three primary actions', () => {
    renderToolbar({ math: false }, { collapseGroups: true });
    const styleGroup = container.querySelector('[data-testid="format-toolbar-group-style"]')!;
    const primary = ['format-bold', 'format-italic', 'format-underline'];
    for (const id of primary) {
      expect(styleGroup.querySelector(`[data-testid="${id}"]`)).not.toBeNull();
    }
    const overflow = styleGroup.querySelector('[data-testid="format-toolbar-overflow-style"]');
    expect(overflow).not.toBeNull();
    expect(overflow?.getAttribute('data-expanded')).toBe('false');
    // Overflow stays mounted (CSS collapse); strike must live there, not in the primary slot.
    expect(overflow?.querySelector('[data-testid="format-strike"]')).not.toBeNull();
    expect(styleGroup.querySelector('[data-testid="format-toolbar-expand-style"]')).not.toBeNull();
  });
});
