/**
 * @vitest-environment happy-dom
 */
import { act, createElement, type ComponentProps, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/i18n/locales/en.json';
import { FormatToolbarGroup } from './FormatToolbarGroup';
import { FormatToolbarButton } from './FormatToolbarButton';

function wrapIntl(element: ReactElement) {
  return createElement(
    NextIntlClientProvider,
    { locale: 'en', messages: en } as unknown as ComponentProps<typeof NextIntlClientProvider>,
    element,
  );
}

function makeAction(id: string) {
  return createElement(
    FormatToolbarButton,
    {
      key: id,
      label: id,
      testId: id,
      onClick: () => undefined,
    } as unknown as ComponentProps<typeof FormatToolbarButton>,
    id,
  );
}

describe('FormatToolbarGroup', () => {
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

  function renderGroup(actionCount: number, collapseEnabled = false) {
    const actions = Array.from({ length: actionCount }, (_, index) =>
      makeAction(`action-${index + 1}`),
    );
    act(() => {
      root.render(
        wrapIntl(
          createElement(FormatToolbarGroup, {
            groupId: 'style',
            groupLabel: 'Style',
            expandLabel: 'Show more',
            collapseLabel: 'Show less',
            collapseEnabled,
            actions,
          }),
        ),
      );
    });
    return container.querySelector('[data-testid="format-toolbar-group-style"]')!;
  }

  it('shows all actions without expand control when collapse is disabled', () => {
    const group = renderGroup(7, false);
    expect(group.querySelectorAll('button[data-testid^="action-"]').length).toBe(7);
    expect(group.querySelector('[data-testid="format-toolbar-expand-style"]')).toBeNull();
    expect(group.querySelector('[data-testid="format-toolbar-overflow-style"]')).toBeNull();
  });

  it('collapses overflow behind expand control when collapse is enabled', () => {
    const group = renderGroup(7, true);
    expect(group.querySelector('[data-testid="format-toolbar-expand-style"]')).not.toBeNull();
    const overflow = group.querySelector('[data-testid="format-toolbar-overflow-style"]');
    expect(overflow).not.toBeNull();
    expect(overflow?.getAttribute('data-expanded')).toBe('false');
    expect(overflow?.getAttribute('aria-hidden')).toBe('true');
    expect(group.querySelector('[data-testid="action-4"]')).not.toBeNull();
  });

  it('reveals overflow after expand', () => {
    const group = renderGroup(7, true);
    const expand = group.querySelector(
      '[data-testid="format-toolbar-expand-style"]',
    ) as HTMLButtonElement;
    act(() => {
      expand.click();
    });
    const overflow = group.querySelector('[data-testid="format-toolbar-overflow-style"]');
    expect(overflow?.getAttribute('data-expanded')).toBe('true');
    expect(overflow?.getAttribute('aria-hidden')).toBe('false');
    expect(group.querySelectorAll('button[data-testid^="action-"]').length).toBe(7);
    expect(group.querySelector('[data-testid="action-7"]')).not.toBeNull();
  });

  it('does not show expand control when there are three or fewer actions', () => {
    const group = renderGroup(3, true);
    expect(group.querySelectorAll('button[data-testid^="action-"]').length).toBe(3);
    expect(group.querySelector('[data-testid="format-toolbar-expand-style"]')).toBeNull();
  });
});
