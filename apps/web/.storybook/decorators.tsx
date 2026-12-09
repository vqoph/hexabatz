import { useEffect, useMemo, type ReactNode } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { Provider } from 'react-redux';
import { useTheme } from 'next-themes';
import { NextIntlClientProvider } from 'next-intl';
import { useSelector } from 'react-redux';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { CoreWasmProvider } from '@/providers/CoreWasmProvider';
import type { RootState } from '@/store/store';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';
import { createStorybookStore, type StorybookPreloadedState } from './mocks/store';

const messagesByLocale = { en, fr } as const;

type StoryTheme = 'light' | 'dark';

function resolveTheme(value: unknown): StoryTheme {
  return value === 'dark' ? 'dark' : 'light';
}

/**
 * Syncs the Storybook theme toolbar with `document.documentElement`
 * (`data-theme`) so CSS tokens and Tailwind `dark:` variants apply.
 */
function ThemeDocumentSync({ theme, children }: { theme: StoryTheme; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <div data-theme={theme} className="min-h-full bg-page text-gray-900 dark:text-gray-100">
      {children}
    </div>
  );
}

/**
 * Keeps `next-themes` in sync with the Storybook theme toolbar so
 * components using `useTheme()` (e.g. ThemeSwitcher) stay consistent.
 */
function NextThemesSync({ theme }: { theme: StoryTheme }) {
  const { setTheme } = useTheme();

  useEffect(() => {
    setTheme(theme);
  }, [theme, setTheme]);

  return null;
}

/**
 * Storybook I18n wrapper mirroring `I18nProvider` but with synchronous
 * message loading so stories / play functions never render `null`.
 */
function StorybookI18nProvider({ children }: { children: ReactNode }) {
  const locale = useSelector((state: RootState) => state.locale.current);
  const messages = messagesByLocale[locale] ?? messagesByLocale.fr;

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      {children}
    </NextIntlClientProvider>
  );
}

function StorybookStoreProvider({
  preloadedState,
  children,
}: {
  preloadedState?: StorybookPreloadedState;
  children: ReactNode;
}) {
  const store = useMemo(
    () => createStorybookStore(preloadedState),
    // Recreate when the story's preloaded state identity changes

    [preloadedState],
  );

  return <Provider store={store}>{children}</Provider>;
}

/**
 * Applies `data-theme` from the Storybook theme toolbar (`light` / `dark`).
 */
export const withTheme: Decorator = (Story, context) => {
  const theme = resolveTheme(context.globals.theme);

  return (
    <ThemeDocumentSync theme={theme}>
      <Story />
    </ThemeDocumentSync>
  );
};

/**
 * Wraps stories with app providers (Theme + Store + I18n + Toast).
 *
 * Optional story parameters:
 * ```ts
 * parameters: {
 *   store: { preloadedState: createAuthenticatedPreloadedState() },
 * }
 * ```
 *
 * Later agents should rely on this global decorator; do not re-wrap unless
 * you need an isolated provider tree for a single story.
 */
export const withAppProviders: Decorator = (Story, context) => {
  const theme = resolveTheme(context.globals.theme);
  const preloadedState = context.parameters.store?.preloadedState as
    StorybookPreloadedState | undefined;

  return (
    <CoreWasmProvider>
      <ThemeProvider>
        <NextThemesSync theme={theme} />
        <StorybookStoreProvider preloadedState={preloadedState}>
          <StorybookI18nProvider>
            <ToastProvider>
              <Story />
            </ToastProvider>
          </StorybookI18nProvider>
        </StorybookStoreProvider>
      </ThemeProvider>
    </CoreWasmProvider>
  );
};
