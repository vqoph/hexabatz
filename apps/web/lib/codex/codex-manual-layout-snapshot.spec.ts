import { describe, expect, it } from 'vitest';
import {
  hasManualLayoutSnapshot,
  loadManualLayoutSnapshot,
  mergeManualLayoutRestore,
  saveManualLayoutSnapshot,
  type CodexManualLayoutStorage,
} from './codex-manual-layout-snapshot';

function memoryStorage(): CodexManualLayoutStorage & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

describe('codex-manual-layout-snapshot', () => {
  it('round-trips positions through storage', () => {
    const storage = memoryStorage();
    saveManualLayoutSnapshot('doc-1', { a: { x: 10, y: 20 }, b: { x: 30, y: 40 } }, storage);
    expect(hasManualLayoutSnapshot('doc-1', storage)).toBe(true);
    expect(loadManualLayoutSnapshot('doc-1', storage)).toEqual({
      a: { x: 10, y: 20 },
      b: { x: 30, y: 40 },
    });
  });

  it('returns null for missing or corrupt entries', () => {
    const storage = memoryStorage();
    expect(loadManualLayoutSnapshot('missing', storage)).toBeNull();
    storage.setItem('codex.manualLayout.bad', 'not-json');
    expect(loadManualLayoutSnapshot('bad', storage)).toBeNull();
  });

  it('merges snapshot with current positions for unknown cards', () => {
    const merged = mergeManualLayoutRestore({ a: { x: 1, y: 2 } }, ['a', 'b'], {
      a: { x: 9, y: 9 },
      b: { x: 5, y: 6 },
    });
    expect(merged).toEqual({ a: { x: 1, y: 2 }, b: { x: 5, y: 6 } });
  });
});
