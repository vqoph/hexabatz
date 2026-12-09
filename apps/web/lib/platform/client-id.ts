const STORAGE_KEY = 'hexabatz.clientId';

/**
 * Opaque per-tab client id for events-stream echo suppression (`X-Client-Id`).
 * Stored in sessionStorage so each browser tab is a distinct client.
 */
export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    const existing = sessionStorage.getItem(STORAGE_KEY);
    if (existing && existing.length > 0) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // sessionStorage unavailable (private mode quirks) — ephemeral id for this JS realm.
    return crypto.randomUUID();
  }
}
