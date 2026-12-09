import type { StorybookPreloadedState } from './mocks/store';

declare module 'storybook/internal/csf' {
  interface Parameters {
    /** Redux preloaded state for `withAppProviders` (see `.storybook/mocks`). */
    store?: {
      preloadedState?: StorybookPreloadedState;
    };
  }
}

export {};
