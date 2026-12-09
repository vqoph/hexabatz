import type { CodexLayoutPosition } from '@/lib/codex/codex-organized-layout';

export type CodexPositionMap = Record<string, CodexLayoutPosition>;

export type CodexManualLayoutStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
};

function storageKey(documentId: string): string {
  return `codex.manualLayout.${documentId}`;
}

function defaultStorage(): CodexManualLayoutStorage | null {
  if (typeof globalThis === 'undefined') return null;
  try {
    const storage = (globalThis as { localStorage?: CodexManualLayoutStorage }).localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}

function parseSnapshot(raw: string): CodexPositionMap | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const out: CodexPositionMap = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        value &&
        typeof value === 'object' &&
        typeof (value as CodexLayoutPosition).x === 'number' &&
        typeof (value as CodexLayoutPosition).y === 'number'
      ) {
        out[id] = { x: (value as CodexLayoutPosition).x, y: (value as CodexLayoutPosition).y };
      }
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}

export function loadManualLayoutSnapshot(
  documentId: string,
  storage: CodexManualLayoutStorage | null = defaultStorage(),
): CodexPositionMap | null {
  if (!documentId || !storage) return null;
  const raw = storage.getItem(storageKey(documentId));
  if (!raw) return null;
  return parseSnapshot(raw);
}

export function saveManualLayoutSnapshot(
  documentId: string,
  positions: CodexPositionMap,
  storage: CodexManualLayoutStorage | null = defaultStorage(),
): void {
  if (!documentId || !storage) return;
  try {
    storage.setItem(storageKey(documentId), JSON.stringify(positions));
  } catch {
    // Quota / private mode — ignore.
  }
}

export function hasManualLayoutSnapshot(
  documentId: string,
  storage: CodexManualLayoutStorage | null = defaultStorage(),
): boolean {
  return loadManualLayoutSnapshot(documentId, storage) !== null;
}

/**
 * Restore snapshot for existing cards; cards missing from the snapshot keep
 * their current positions (or are omitted so callers can leave them unchanged).
 */
export function mergeManualLayoutRestore(
  snapshot: CodexPositionMap,
  cardIds: readonly string[],
  currentPositions: CodexPositionMap,
): CodexPositionMap {
  const positions: CodexPositionMap = {};
  for (const id of cardIds) {
    const fromSnapshot = snapshot[id];
    if (fromSnapshot) {
      positions[id] = fromSnapshot;
    } else if (currentPositions[id]) {
      positions[id] = currentPositions[id]!;
    }
  }
  return positions;
}
