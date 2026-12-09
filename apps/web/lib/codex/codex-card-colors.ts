/**
 * Resolve Codex card paper/ink hex from shared-assets JSON.
 * Token rules (validity, default yellow) live in ts-shared (`colors.json` `_rules`).
 */

import colorsJson from 'shared-assets/codex/colors.json';
import {
  resolveCodexCardColor,
  type CodexCardColor,
  type CodexCardColorScheme,
  type CodexCardColorStyle,
} from 'ts-shared';

type CodexColorPaint = { light: CodexCardColorStyle; dark: CodexCardColorStyle };

function isCodexColorPaint(value: unknown): value is CodexColorPaint {
  if (value === null || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    entry.light !== null &&
    typeof entry.light === 'object' &&
    entry.dark !== null &&
    typeof entry.dark === 'object'
  );
}

/** Paint table only — skip `_rules` (not a color token). */
function paintForToken(token: string): CodexColorPaint | undefined {
  if (token === '_rules') return undefined;
  const raw = (colorsJson as Record<string, unknown>)[token];
  return isCodexColorPaint(raw) ? raw : undefined;
}

/** Resolved bg/border hex for a token + scheme (unknown/missing → yellow). */
export function resolveCodexCardColorStyle(
  color: CodexCardColor | null | undefined,
  scheme: CodexCardColorScheme = 'light',
): CodexCardColorStyle {
  const token = resolveCodexCardColor(color);
  const yellow = paintForToken('yellow');
  if (yellow === undefined) {
    throw new Error('shared-assets/codex/colors.json is missing the yellow token');
  }
  const entry = paintForToken(token) ?? yellow;
  return scheme === 'dark' ? entry.dark : entry.light;
}
