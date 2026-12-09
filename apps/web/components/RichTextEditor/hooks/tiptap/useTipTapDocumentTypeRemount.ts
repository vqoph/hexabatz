import { useEffect, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import type { DocumentType, TypographyLocale } from 'ts-shared';
import { createDocumentEditorExtensions } from '../../helpers/documentEditorExtensions';
import { recordSetContentFlush } from '../../helpers/editorPerfCounters';
import { toWireMarkdown } from '../../helpers/markdownWire';

type UseTipTapDocumentTypeRemountOptions = {
  editor: Editor | null;
  documentType: DocumentType;
  /** Document type the editor was created with (extensions are fixed at creation). */
  initialDocumentType: DocumentType;
  placeholder: string | undefined;
  locale: TypographyLocale;
  localeRef: RefObject<TypographyLocale>;
  /** True while we apply markdown → TipTap, so `onUpdate` must not echo it back. */
  applyingExternalRef: RefObject<boolean>;
  flushPendingMarkdown: () => void;
};

/**
 * TipTap extensions are fixed at creation, but some depend on the document type.
 * When the type changes, swap the extensions and re-apply the current content.
 */
export function useTipTapDocumentTypeRemount({
  editor,
  documentType,
  initialDocumentType,
  placeholder,
  locale,
  localeRef,
  applyingExternalRef,
  flushPendingMarkdown,
}: UseTipTapDocumentTypeRemountOptions): void {
  useEffect(() => {
    if (!editor || documentType === initialDocumentType) return;

    flushPendingMarkdown();
    const currentMarkdown = toWireMarkdown(editor.getMarkdown(), localeRef.current);
    const newExtensions = createDocumentEditorExtensions(placeholder, locale, documentType);

    // TipTap setContent may flushSync via React NodeViews — leave the effect
    // stack first (same as edit-window remount / find sync).
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || editor.view.isDestroyed) return;
      editor.setOptions({
        extensions: newExtensions,
      });
      applyingExternalRef.current = true;
      recordSetContentFlush();
      editor.commands.setContent(currentMarkdown, {
        contentType: 'markdown',
        emitUpdate: false,
      });
      applyingExternalRef.current = false;
    });
    return () => {
      cancelled = true;
    };
  }, [
    editor,
    documentType,
    initialDocumentType,
    placeholder,
    locale,
    localeRef,
    applyingExternalRef,
    flushPendingMarkdown,
  ]);
}
