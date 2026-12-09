import { describe, expect, it } from 'vitest';
import {
  CODEX_CARD_COLOR_TOKENS,
  CODEX_CARD_COLOR_YELLOW,
  codexCardColorAfterLayerChange,
  codexCardColorPalette,
  isCodexCardColor,
  isCodexCardColorForLayer,
  resolveCodexCardColor,
} from './codex-colors';

describe('codex-colors', () => {
  it('derives the OpenAPI token list and default from colors.json `_rules`', () => {
    expect(CODEX_CARD_COLOR_YELLOW).toBe('yellow');
    expect(CODEX_CARD_COLOR_TOKENS[0]).toBe('yellow');
    expect(CODEX_CARD_COLOR_TOKENS).toHaveLength(19);
    expect(isCodexCardColor('yellow')).toBe(true);
    expect(isCodexCardColor('_rules')).toBe(false);
    expect(resolveCodexCardColor(undefined)).toBe('yellow');
  });

  it('resolves layer palettes and after-layer resets from `_rules`', () => {
    expect(codexCardColorPalette('fabula')).toContain('seafoam');
    expect(codexCardColorPalette('sjuzhet')).toContain('coral');
    expect(isCodexCardColorForLayer('seafoam', 'fabula')).toBe(true);
    expect(isCodexCardColorForLayer('seafoam', 'sjuzhet')).toBe(false);
    expect(codexCardColorAfterLayerChange('seafoam', 'sjuzhet')).toBe('yellow');
    expect(codexCardColorAfterLayerChange('yellow', 'sjuzhet')).toBe('yellow');
  });
});
