/** Test-only editor performance counters (e2e / fixtures). */

export type EditorPerfSnapshot = {
  getMarkdownCalls: number;
  pageFlowRecompute: number;
  typographyFullPass: number;
  typographyCaretLocalPass: number;
  setContentFlush: number;
  editWindowMount: number;
  editWindowShift: number;
};

type EditorPerfCounters = EditorPerfSnapshot & {
  reset: () => void;
};

const EMPTY: EditorPerfSnapshot = {
  getMarkdownCalls: 0,
  pageFlowRecompute: 0,
  typographyFullPass: 0,
  typographyCaretLocalPass: 0,
  setContentFlush: 0,
  editWindowMount: 0,
  editWindowShift: 0,
};

let counters: EditorPerfSnapshot = { ...EMPTY };

function isEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_TEST_FIXTURES === 'true';
}

function publish(): void {
  if (!isEnabled() || typeof window === 'undefined') return;
  const api: EditorPerfCounters = {
    ...counters,
    reset: resetEditorPerfCounters,
  };
  (window as unknown as { __hexabatzEditorPerf?: EditorPerfCounters }).__hexabatzEditorPerf = api;
}

export function resetEditorPerfCounters(): void {
  counters = { ...EMPTY };
  publish();
}

function bump(field: keyof EditorPerfSnapshot): void {
  if (!isEnabled()) return;
  counters[field] += 1;
  publish();
}

export function recordGetMarkdownCall(): void {
  bump('getMarkdownCalls');
}

export function recordPageFlowRecompute(): void {
  bump('pageFlowRecompute');
}

export function recordTypographyFullPass(): void {
  bump('typographyFullPass');
}

export function recordTypographyCaretLocalPass(): void {
  bump('typographyCaretLocalPass');
}

export function recordSetContentFlush(): void {
  bump('setContentFlush');
}

export function recordEditWindowMount(): void {
  bump('editWindowMount');
}

export function recordEditWindowShift(): void {
  bump('editWindowShift');
}

if (typeof window !== 'undefined') {
  publish();
}

declare global {
  interface Window {
    __hexabatzEditorPerf?: EditorPerfCounters;
  }
}

export {};
