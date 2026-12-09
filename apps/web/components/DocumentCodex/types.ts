import type { CodexAutoLayoutStrategy } from '@/lib/codex/codex-auto-layout';

export type CodexCanvasMode = 'postit' | 'mindmap' | 'waterfall';

export type CodexBrowseMode = 'all' | 'fabulaNarration' | 'sjuzhet';

export type CodexLayoutMenuStrategy = CodexAutoLayoutStrategy | 'manual';
