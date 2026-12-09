import { describe, expect, it } from 'vitest';
import { attachCodeFontMetrics } from './document-font-metrics';
import type { FontAdvanceMetrics } from './wasm/core-api';

const body: FontAdvanceMetrics = {
  id: 'literata',
  unitsPerEm: 1000,
  advances: { a: 500 },
  fallbackAdvance: 500,
};

const mono: FontAdvanceMetrics = {
  id: 'jetbrains-mono',
  unitsPerEm: 1000,
  advances: { a: 600 },
  fallbackAdvance: 600,
};

describe('attachCodeFontMetrics', () => {
  it('nests jetbrains-mono under codeMetrics', () => {
    const payload = attachCodeFontMetrics(body, mono);
    expect(payload.id).toBe('literata');
    expect(payload.codeMetrics?.id).toBe('jetbrains-mono');
    expect(payload.codeMetrics?.advances.a).toBe(600);
  });
});
