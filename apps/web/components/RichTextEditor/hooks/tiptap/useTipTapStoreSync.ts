import { useEffect, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import type { TypographyLocale } from 'ts-shared';
import { recordGetMarkdownCall, recordSetContentFlush } from '../../helpers/editorPerfCounters';
import { shouldRebindTipTapFromStore, toWireMarkdown } from '../../helpers/markdownWire';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';

type UseTipTapStoreSyncOptions = {
  editor: Editor | null;
  mode: EditorMode;
  /** Store markdown (full document). */
  markdown: string;
  locale: TypographyLocale;
  editable: boolean;
  isWindowMode: boolean;
  modeRef: RefObject<EditorMode>;
  localeRef: RefObject<TypographyLocale>;
  markdownRef: RefObject<string>;
  onMarkdownChangeRef: RefObject<(markdown: string) => void>;
  /** True while we apply store → TipTap, so `onUpdate` must not echo it back. */
  applyingExternalRef: RefObject<boolean>;
  /** Local (mounted slice) wire markdown currently held by TipTap. */
  mountedLocalRef: RefObject<string>;
  isWindowModeRef: RefObject<boolean>;
  assembleLocalRef: RefObject<(local: string) => string>;
  flushPendingMarkdown: () => void;
  flushMarkdownToStore: (next: string) => void;
};

/**
 * Keeps TipTap and the document store aligned in both directions at the edges:
 * flush on blur (editor → store) and rebind on external store changes
 * (store → editor: autosave normalize, reload, remote events).
 */
export function useTipTapStoreSync({
  editor,
  mode,
  markdown,
  locale,
  editable,
  isWindowMode,
  modeRef,
  localeRef,
  markdownRef,
  onMarkdownChangeRef,
  applyingExternalRef,
  mountedLocalRef,
  isWindowModeRef,
  assembleLocalRef,
  flushPendingMarkdown,
  flushMarkdownToStore,
}: UseTipTapStoreSyncOptions): void {
  useEffect(() => {
    if (!editor || mode !== 'visual') return;
    const dom = editor.view.dom;
    const onBlur = () => {
      flushPendingMarkdown();
      if (modeRef.current !== 'visual') return;
      recordGetMarkdownCall();
      const local = toWireMarkdown(editor.getMarkdown(), localeRef.current);
      if (isWindowModeRef.current) {
        const full = assembleLocalRef.current(local);
        flushMarkdownToStore(full);
      } else if (local !== markdownRef.current) {
        flushMarkdownToStore(local);
      }
    };
    dom.addEventListener('focusout', onBlur);
    return () => dom.removeEventListener('focusout', onBlur);
  }, [
    editor,
    mode,
    flushPendingMarkdown,
    flushMarkdownToStore,
    modeRef,
    localeRef,
    isWindowModeRef,
    assembleLocalRef,
    markdownRef,
  ]);

  useEffect(() => {
    if (!editor || mode !== 'visual') return;
    if (isWindowMode) return;

    const wire = toWireMarkdown(markdown, locale);
    recordGetMarkdownCall();
    const live = toWireMarkdown(editor.getMarkdown(), locale);
    const hasFocus = editor.view.hasFocus();
    // External updates (autosave normalize, reload, remote events) — never echo live
    // typing back into TipTap while editable+focused. Read-only peers must
    // always rebind: setContentGuarded no-ops store writes, and TipTap can keep
    // focus after setEditable(false).
    if (
      !shouldRebindTipTapFromStore({
        wireEqualsLive: wire === live,
        editable,
        hasFocus,
      })
    ) {
      return;
    }

    // Editable: push wire normalize into the store first (caret-safe). Read-only
    // skips that write (guarded setter) and applies wire directly below.
    if (editable && wire !== markdown) {
      if (markdownRef.current !== wire) {
        markdownRef.current = wire;
        onMarkdownChangeRef.current(wire);
      }
      return;
    }
    // TipTap setContent may flushSync via React NodeViews — leave the effect
    // stack first (same as edit-window remount / find sync).
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || editor.view.isDestroyed) return;
      if (
        !shouldRebindTipTapFromStore({
          wireEqualsLive: false,
          editable,
          hasFocus: editor.view.hasFocus(),
        })
      ) {
        return;
      }
      applyingExternalRef.current = true;
      recordSetContentFlush();
      editor.commands.setContent(wire, {
        contentType: 'markdown',
        emitUpdate: false,
      });
      applyingExternalRef.current = false;
      // Keep local wire in sync for onUpdate echo-guard (layout effect also tracks
      // edit-window mounts; this covers non-window external setContent).
      mountedLocalRef.current = wire;
    });
    return () => {
      cancelled = true;
    };
  }, [
    editor,
    markdown,
    mode,
    locale,
    isWindowMode,
    editable,
    markdownRef,
    onMarkdownChangeRef,
    applyingExternalRef,
    mountedLocalRef,
  ]);
}
