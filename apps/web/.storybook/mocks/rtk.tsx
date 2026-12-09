import { useRef, type ReactNode } from 'react';
import { useStore } from 'react-redux';
import type { Decorator } from '@storybook/react-vite';
import { enhancedApi } from '@/store/api/generated';
import type { AppDispatch } from '@/store/store';
import { mockDocuments } from './fixtures';

// Register generated endpoints + enhancements before upsertQueryData
import '@/store/store';

type SeedFn = (dispatch: AppDispatch) => void;

/**
 * Seeds RTK Query cache before the story mounts so hooks resolve from
 * fixtures instead of hitting the network.
 */
export function withRtkQueryData(seed: SeedFn): Decorator {
  return function RtkQueryDataDecorator(Story) {
    return (
      <RtkQuerySeeder seed={seed}>
        <Story />
      </RtkQuerySeeder>
    );
  };
}

function RtkQuerySeeder({ seed, children }: { seed: SeedFn; children: ReactNode }) {
  const store = useStore();
  const seeded = useRef<boolean | null>(null);

  if (seeded.current === null) {
    seed(store.dispatch as AppDispatch);
    seeded.current = true;
  }

  return children;
}

/** Cache seed for DocumentList with fixture documents. */
export const seedAllDocuments: SeedFn = (dispatch) => {
  dispatch(enhancedApi.util.upsertQueryData('getAllDocuments', {}, mockDocuments));
};

/** Cache seed for DocumentList empty state. */
export const seedEmptyDocuments: SeedFn = (dispatch) => {
  dispatch(enhancedApi.util.upsertQueryData('getAllDocuments', {}, []));
};

/** Cache seed for DocumentSidebar / editor stories. */
export const seedDocument: SeedFn = (dispatch) => {
  const document = mockDocuments[0];
  dispatch(enhancedApi.util.upsertQueryData('getDocument', document.id, document));
  dispatch(enhancedApi.util.upsertQueryData('getAllDocuments', {}, mockDocuments));
};

/**
 * Leaves queries uncached and parks `fetch` so RTK stays in loading.
 * Returns a cleanup for `beforeEach`.
 */
export function hangNetworkRequests(): () => void {
  const originalFetch = window.fetch;
  window.fetch = () => new Promise<Response>(() => undefined);
  return () => {
    window.fetch = originalFetch;
  };
}
