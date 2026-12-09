import type { Editor } from '@tiptap/react';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';

export type EditWindowLoader = 'previous' | 'next' | 'navigate' | null;

export type FocusGlobalLineResult = {
  localLine: number | null;
  navigated: boolean;
};

export type UseDocumentEditWindowOptions = {
  fullMarkdown: string;
  onFullMarkdownChange: (markdown: string) => void;
  editor: Editor | null;
  /** TipTap remount / visual-only gates — keep `mode === 'visual'` only. */
  isVisualMode: boolean;
  /**
   * When false (read-only / pages preview), always accept external fullMarkdown
   * updates even if TipTap still has focus after setEditable(false).
   */
  editable?: boolean;
  /**
   * Edge-scroll listeners (visual or source). Must not reuse `isVisualMode` or
   * source shifts would remount TipTap.
   */
  edgeScrollEnabled: boolean;
  scrollContainerRef: React.RefObject<HTMLElement | null>;
};

export type UseDocumentEditWindowResult = {
  isWindowMode: boolean;
  /** Markdown mounted in TipTap (window slice or full body). */
  editorMarkdown: string;
  /**
   * Absolute UTF-16 start of the mounted slice (0 when not in window mode).
   * React state — safe to read during render (do not use windowRef.current).
   */
  mountedAbsoluteBase: number;
  /** Provider / PageFlow assembled body (always full). */
  assembledMarkdown: string;
  handleEditorMarkdownChange: (localMarkdown: string) => void;
  focusGlobalLine: (globalLine: number) => FocusGlobalLineResult;
  focusAbsoluteOffset: (absoluteOffset: number) => FocusGlobalLineResult;
  shiftWindow: (delta: -1 | 1) => boolean;
  windowRef: React.RefObject<WasmDocumentEditWindowHandle | null>;
  /** Splice local editor markdown into the full body and return assembled content. */
  assembleLocalMarkdown: (localMarkdown: string) => string;
  loader: EditWindowLoader;
  /** Bumped on each chapter navigation so loader UI can remount. */
  loaderEpoch: number;
  showNavigateLoader: () => void;
  completeNavigateLoader: () => void;
};
