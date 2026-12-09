import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { DocumentFindMatch } from 'ts-shared';
import type { Editor } from '@tiptap/react';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import { pageFlowSettle } from '../editWindow/pageFlowSettle';
import { scrollPosToViewportOffset } from '../reader/viewportAnchor';
import { computeFindMatches, matchIdentity } from './documentFindCore';
import { FIND_MATCH_ACTIVE_CLASS, FIND_MATCH_CLASS } from './documentFindDecorations';

export const documentFindPluginKey = new PluginKey('documentFind');

export type DocumentFindHighlightMeta = {
  matches: DocumentFindMatch[];
  activeIndex: number;
  mountedStart: number;
  mountedLength: number;
  fullUtf16Length: number;
};

/**
 * Convert a UTF-16 offset within TipTap `textContent` to a ProseMirror position.
 *
 * Returns `null` when the offset is past the mounted TipTap text (do **not** jump
 * to `docSize` — that scrolls to the bottom and was the CTA full-doc reveal bug).
 */
function estimatePosForLocalUtf16(editor: Editor, localUtf16: number): number | null {
  if (localUtf16 <= 0) return 0;

  const doc = editor.state.doc;
  const textLen = doc.textContent?.length ?? 0;
  if (localUtf16 > textLen) return null;

  // Walk text nodes counting JS string length (same space as doc.textContent).
  // Important: `return false` in descendants only skips children — it does NOT
  // stop the whole walk, so we must gate with `found` to avoid overwriting pmPos.
  let charCount = 0;
  let pmPos = 0;
  let found = false;

  doc.descendants((node, pos) => {
    if (found) return false;

    if (node.isText && node.text) {
      const nodeLen = node.text.length;
      if (charCount + nodeLen >= localUtf16) {
        pmPos = pos + (localUtf16 - charCount);
        found = true;
        return false;
      }
      charCount += nodeLen;
    }
    return true;
  });

  return found ? Math.min(pmPos, doc.content.size) : null;
}

function buildDecorations(editor: Editor, meta: DocumentFindHighlightMeta): DecorationSet {
  const decorations: Decoration[] = [];
  const { matches, activeIndex, mountedStart, mountedLength } = meta;

  matches.forEach((match, index) => {
    for (const segment of match.segments) {
      const segEnd = segment.location + segment.length;
      if (segEnd <= mountedStart || segment.location >= mountedStart + mountedLength) {
        continue;
      }
      const localStart = Math.max(0, segment.location - mountedStart);
      const localEnd = Math.min(mountedLength, segEnd - mountedStart);
      const from = estimatePosForLocalUtf16(editor, localStart);
      const to = estimatePosForLocalUtf16(editor, localEnd);
      if (from === null || to === null || to <= from) continue;
      decorations.push(
        Decoration.inline(from, to, {
          class: index === activeIndex ? FIND_MATCH_ACTIVE_CLASS : FIND_MATCH_CLASS,
        }),
      );
    }
  });

  return DecorationSet.create(editor.state.doc, decorations);
}

export const DocumentFindHighlight = Extension.create({
  name: 'documentFindHighlight',

  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: documentFindPluginKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const meta = tr.getMeta(documentFindPluginKey) as DocumentFindHighlightMeta | undefined;
            if (meta) {
              return buildDecorations(editor, meta);
            }
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return documentFindPluginKey.getState(state) ?? DecorationSet.empty;
          },
        },
      }),
    ];
  },
});

export function setDocumentFindHighlights(editor: Editor, meta: DocumentFindHighlightMeta): void {
  editor.view.dispatch(editor.state.tr.setMeta(documentFindPluginKey, meta));
}

function isPagesViewMode(scrollRoot: HTMLElement | null): boolean {
  return scrollRoot?.getAttribute('data-view-mode') === 'pages';
}

export type ScrollToFindMatchOptions = {
  scrollBehavior?: ScrollBehavior;
  /** Called after scroll has been applied (and PageFlow has settled in pages mode). */
  onPositioned?: () => void;
  offsetFromTop?: number;
};

/**
 * Scroll the active TipTap find match into view.
 *
 * Pages mode uses the same sequential pipeline as outline jumps: settle layout,
 * then scroll once, then a brief post-scroll settle before `onPositioned`.
 */
export function scrollToFindMatch(
  editor: Editor,
  scrollRoot: HTMLElement,
  meta: DocumentFindHighlightMeta,
  match: DocumentFindMatch,
  options?: ScrollToFindMatchOptions,
): void {
  const segment = match.segments[0];
  if (!segment) return;
  const localStart = Math.max(0, segment.location - meta.mountedStart);
  let from = estimatePosForLocalUtf16(editor, localStart);

  if (from === null) {
    from = 0;
  }

  // Never call `.focus()` — that steals the caret from the find bar (same bug as
  // iOS `becomeFirstResponder` on reveal). Selection + scroll still work unfocused.
  editor.chain().setTextSelection(from).run();

  const offsetFromTop = options?.offsetFromTop ?? 96;
  const scrollBehavior = options?.scrollBehavior ?? 'smooth';
  const onPositioned = options?.onPositioned;

  const applyScroll = () => {
    scrollPosToViewportOffset(editor.view, scrollRoot, from, offsetFromTop, scrollBehavior);
  };

  void (async () => {
    if (isPagesViewMode(scrollRoot)) {
      await pageFlowSettle({
        container: scrollRoot,
        repeatUntilTimeout: true,
        requireEvent: false,
        stableGeometry: true,
        maxMs: 450,
      });
      applyScroll();
      await pageFlowSettle({
        container: scrollRoot,
        repeatUntilTimeout: true,
        stableGeometry: true,
        maxMs: 450,
        onPageFlow: applyScroll,
      });
    } else {
      applyScroll();
    }
    onPositioned?.();
  })();
}

export function getEditWindowMountedMeta(
  editWindow: WasmDocumentEditWindowHandle | null | undefined,
  fullLength: number,
): Pick<DocumentFindHighlightMeta, 'mountedStart' | 'mountedLength'> {
  if (!editWindow) {
    return { mountedStart: 0, mountedLength: fullLength };
  }
  return {
    mountedStart: editWindow.mountedAbsoluteRange.location,
    mountedLength: editWindow.mountedAbsoluteRange.length,
  };
}

/**
 * Build TipTap-space highlight meta from markdown-absolute matches.
 *
 * Same fix as PR #19: decorations must use ProseMirror `textContent` offsets,
 * not markdown UTF-16. State still keeps markdown-absolute matches for remount
 * / replace / source mode; this only maps the active occurrence onto TipTap.
 */
export function buildVisualHighlightMeta(args: {
  editor: Editor;
  editWindow: WasmDocumentEditWindowHandle | null | undefined;
  absoluteMatches: DocumentFindMatch[];
  activeIndex: number;
  query: string;
  caseSensitive: boolean;
  fullMarkdownUtf16Length: number;
}): DocumentFindHighlightMeta {
  const {
    editor,
    editWindow,
    absoluteMatches,
    activeIndex,
    query,
    caseSensitive,
    fullMarkdownUtf16Length,
  } = args;

  const tipTapText = editor.state.doc.textContent;
  const tipTapMatches = computeFindMatches(tipTapText, query, caseSensitive);
  const mounted = getEditWindowMountedMeta(editWindow, fullMarkdownUtf16Length);

  const absInWindow = absoluteMatches.filter((match) => {
    const loc = match.segments[0]?.location ?? -1;
    return loc >= mounted.mountedStart && loc < mounted.mountedStart + mounted.mountedLength;
  });

  const active = absoluteMatches[activeIndex];
  const activeId = active ? matchIdentity(active) : null;
  let tipTapActive = 0;
  if (activeId) {
    const order = absInWindow.findIndex((m) => matchIdentity(m) === activeId);
    tipTapActive = order >= 0 ? order : 0;
  }
  if (tipTapMatches.length === 0) {
    tipTapActive = 0;
  } else {
    tipTapActive = Math.min(tipTapActive, tipTapMatches.length - 1);
  }

  return {
    matches: tipTapMatches,
    activeIndex: tipTapActive,
    // TipTap-local coordinates (PR #19): decorations walk textContent from 0.
    mountedStart: 0,
    mountedLength: tipTapText.length,
    fullUtf16Length: tipTapText.length,
  };
}
