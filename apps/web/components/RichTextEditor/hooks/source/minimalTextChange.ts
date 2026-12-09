export type MinimalTextChange = { from: number; to: number; insert: string };

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

/**
 * Smallest single replacement that turns `current` into `next`, or null when
 * they are equal. Used so external syncs do not replace the whole document
 * (which would reset the caret and scroll position).
 */
export function minimalTextChange(current: string, next: string): MinimalTextChange | null {
  if (current === next) return null;

  const maxPrefix = Math.min(current.length, next.length);
  let start = 0;
  while (start < maxPrefix && current.charCodeAt(start) === next.charCodeAt(start)) {
    start += 1;
  }

  let endCurrent = current.length;
  let endNext = next.length;
  while (
    endCurrent > start &&
    endNext > start &&
    current.charCodeAt(endCurrent - 1) === next.charCodeAt(endNext - 1)
  ) {
    endCurrent -= 1;
    endNext -= 1;
  }

  // Never split a surrogate pair (emoji and other astral characters).
  if (start > 0 && isHighSurrogate(current.charCodeAt(start - 1))) {
    start -= 1;
  }
  if (endCurrent < current.length && isLowSurrogate(current.charCodeAt(endCurrent))) {
    endCurrent += 1;
    endNext += 1;
  }

  return { from: start, to: endCurrent, insert: next.slice(start, endNext) };
}
