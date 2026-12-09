/** Keyboard actions for in-document find/replace (Google Docs–style). */

export type DocumentFindShortcutAction = 'find' | 'replace' | null;

type ShortcutKeyEvent = Pick<
  KeyboardEvent,
  'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
>;

/**
 * Map a keydown to find/replace. Uses key or physical KeyF/KeyH so layouts and
 * Caps Lock still open the bar. Replace is optional (e.g. disabled when read-only).
 */
export function documentFindShortcutAction(
  event: ShortcutKeyEvent,
  options: { allowReplace?: boolean } = {},
): DocumentFindShortcutAction {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;

  const allowReplace = options.allowReplace !== false;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const code = event.code;

  if (key === 'f' || code === 'KeyF') return 'find';
  if (allowReplace && (key === 'h' || code === 'KeyH')) return 'replace';
  return null;
}
