import type { FontAdvanceMetrics } from './wasm/core-api';

/** JetBrains Mono table nested under body metrics for core measure. */
export type CodeFontAdvanceMetrics = Omit<FontAdvanceMetrics, 'codeMetrics'>;

export type FontAdvanceMetricsPayload = FontAdvanceMetrics & {
  codeMetrics?: CodeFontAdvanceMetrics;
};

/**
 * Attach JetBrains Mono advances for code layout (core `codeMetrics` JSON field).
 */
export function attachCodeFontMetrics(
  bodyMetrics: FontAdvanceMetrics,
  codeMetrics: CodeFontAdvanceMetrics,
): FontAdvanceMetricsPayload {
  const { codeMetrics: _drop, ...body } = bodyMetrics as FontAdvanceMetricsPayload;
  return {
    ...body,
    codeMetrics: {
      id: codeMetrics.id,
      unitsPerEm: codeMetrics.unitsPerEm,
      advances: codeMetrics.advances,
      fallbackAdvance: codeMetrics.fallbackAdvance,
    },
  };
}
