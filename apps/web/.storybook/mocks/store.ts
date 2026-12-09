import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '@/store/api/base';
import userReducer from '@/store/slices/user.slice';
import localeReducer from '@/store/slices/locale.slice';
import { defaultLocale } from '@/i18n/config';
import type { Locale } from '@/i18n/config';
import type { User } from '@/store/slices/user.slice';
import { mockUser } from './fixtures';

// Ensure generated endpoints + enhancements are registered on `baseApi`
// before Storybook stories call RTK Query hooks.
import '@/store/store';

export type StorybookPreloadedState = {
  user?: {
    user: User | null;
    isLoading: boolean;
  };
  locale?: {
    current: Locale;
  };
};

/**
 * Creates a Redux store for Storybook without reading localStorage
 * or firing profile fetches (unlike `makeStore` in production).
 *
 * Pass via story parameters:
 * ```ts
 * parameters: {
 *   store: { preloadedState: createAuthenticatedPreloadedState() },
 * }
 * ```
 */
export function createStorybookStore(preloadedState?: StorybookPreloadedState) {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      user: userReducer,
      locale: localeReducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      user: preloadedState?.user ?? { user: null, isLoading: false },
      locale: preloadedState?.locale ?? { current: defaultLocale },
    },
  });
}

export type StorybookStore = ReturnType<typeof createStorybookStore>;

/** Preloaded state with a logged-in user (App Chrome / Domain). */
export function createAuthenticatedPreloadedState(
  overrides?: Partial<StorybookPreloadedState>,
): StorybookPreloadedState {
  return {
    user: overrides?.user ?? {
      user: mockUser,
      isLoading: false,
    },
    locale: overrides?.locale ?? {
      current: defaultLocale,
    },
  };
}
