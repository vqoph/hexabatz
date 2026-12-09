/**
 * Codex color tokens + layer palettes from `shared-assets/codex/colors.json`.
 * `_rules` holds tokens / default / palettes; every other top-level key is paint hex.
 */

import colorsJson from 'shared-assets/codex/colors.json';

/** Stable color token for a codex card (not raw hex). */
export type CodexCardColor =
  | 'yellow'
  | 'cream'
  | 'sand'
  | 'mint'
  | 'lavender'
  | 'peach'
  | 'slate'
  | 'seafoam'
  | 'teal'
  | 'sage'
  | 'sky'
  | 'indigo'
  | 'mist'
  | 'coral'
  | 'apricot'
  | 'rose'
  | 'terracotta'
  | 'amber'
  | 'blush';

/** Mirrors `CodexLayer` without importing `codex` (avoids a circular module edge). */
type CodexLayerArg = 'fabula' | 'sjuzhet';

export type CodexCardColorScheme = 'light' | 'dark';

export type CodexCardColorStyle = {
  bg: string;
  border: string;
};

type CodexColorRules = {
  tokens: readonly string[];
  default: string;
  palettes: {
    unset: readonly string[];
    fabula: readonly string[];
    sjuzhet: readonly string[];
  };
};

type CodexColorsFile = {
  _rules: CodexColorRules;
  [token: string]: CodexColorRules | { light: CodexCardColorStyle; dark: CodexCardColorStyle };
};

const COLORS = colorsJson as CodexColorsFile;
const RULES = COLORS._rules;

if (RULES === undefined || !Array.isArray(RULES.tokens) || typeof RULES.default !== 'string') {
  throw new Error('shared-assets/codex/colors.json is missing a valid `_rules` block');
}

export const CODEX_CARD_COLOR_YELLOW = 'yellow' as const satisfies CodexCardColor;

/**
 * All known tokens (stable order from `_rules.tokens`).
 * Kept for OpenAPI / class-validator (`@IsIn` needs a compile-time array).
 */
export const CODEX_CARD_COLOR_TOKENS = RULES.tokens as readonly CodexCardColor[];

const TOKEN_SET = new Set<string>(RULES.tokens);

function paletteKey(layer?: CodexLayerArg): 'unset' | 'fabula' | 'sjuzhet' {
  if (layer === 'fabula') return 'fabula';
  if (layer === 'sjuzhet') return 'sjuzhet';
  return 'unset';
}

export function isCodexCardColor(value: unknown): value is CodexCardColor {
  return typeof value === 'string' && TOKEN_SET.has(value);
}

/** Palette for a layer; omitted / unknown layer → unset palette. */
export function codexCardColorPalette(layer?: CodexLayerArg): readonly CodexCardColor[] {
  return RULES.palettes[paletteKey(layer)] as readonly CodexCardColor[];
}

export function isCodexCardColorForLayer(
  color: CodexCardColor | undefined,
  layer?: CodexLayerArg,
): boolean {
  if (color === undefined || !isCodexCardColor(color)) return false;
  return (codexCardColorPalette(layer) as readonly string[]).includes(color);
}

/** Missing or unknown color → default from `_rules`. */
export function resolveCodexCardColor(color: CodexCardColor | null | undefined): CodexCardColor {
  if (color !== null && color !== undefined && isCodexCardColor(color)) return color;
  return RULES.default as CodexCardColor;
}

/**
 * After a layer change: keep the color if it belongs to the new palette;
 * otherwise reset to the default token.
 */
export function codexCardColorAfterLayerChange(
  color: CodexCardColor | undefined,
  nextLayer?: CodexLayerArg,
): CodexCardColor {
  if (color !== undefined && isCodexCardColorForLayer(color, nextLayer)) return color;
  return RULES.default as CodexCardColor;
}
