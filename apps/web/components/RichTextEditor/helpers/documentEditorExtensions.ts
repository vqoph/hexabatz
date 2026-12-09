import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import Placeholder from '@tiptap/extension-placeholder';
import type { AnyExtension } from '@tiptap/core';
import {
  ChapterEndNotes,
  ChapterMarker,
  Citation,
  Dialogue,
  DocumentTypography,
  MathBlock,
  MathInline,
  NoteLink,
  PageFlow,
  PandocStrike,
  PandocUnderline,
  SmallCaps,
  Subscript,
  Superscript,
} from '../extensions';
import { DocumentFindHighlight } from '../find/documentFindHighlight';
import type { TypographyLocale, DocumentType } from 'ts-shared';
import {
  canDocumentHaveHeadings,
  canDocumentHaveLinks,
  canDocumentHaveBlockquotes,
  canDocumentHaveChapters,
  canDocumentHaveNotes,
} from 'ts-shared';
import {
  isNoteLinkHref,
  isSafeEditorLinkHref,
  SAFE_LINK_PROTOCOLS,
} from '@/lib/editor/safe-editor-link';

/**
 * TipTap extensions for the V1 markdown subset (including chapter markers,
 * note links, dialogue lines, and the Pandoc-like pack). Extensions are
 * conditionally included based on documentType.
 *
 * Pandoc wire match/emit goes through packages/core (WASM); TipTap owns UX.
 */
export function createDocumentEditorExtensions(
  placeholder?: string,
  typographyLocale: TypographyLocale = 'en',
  documentType: DocumentType = 'publication',
): AnyExtension[] {
  const allowWebLinks = canDocumentHaveLinks(documentType);
  const allowNotes = canDocumentHaveNotes(documentType);

  const extensions: AnyExtension[] = [
    StarterKit.configure({
      heading: canDocumentHaveHeadings(documentType) ? { levels: [1, 2, 3] } : false,
      bold: {},
      italic: {},
      bulletList: {},
      orderedList: {},
      blockquote: canDocumentHaveBlockquotes(documentType) ? {} : false,
      paragraph: {},
      undoRedo: {},
      listItem: {},
      listKeymap: {},
      link: false,
      code: {},
      codeBlock: {},
      // Replaced by PandocStrike (core ~~ wire + tilde-order-safe tokenizer).
      strike: false,
      horizontalRule: false,
      underline: false,
      hardBreak: {},
      dropcursor: {},
      gapcursor: false,
      trailingNode: false,
    }),
    Dialogue,
    PageFlow,
    DocumentTypography.configure({ locale: typographyLocale }),
    Placeholder.configure({
      placeholder: placeholder ?? 'Start writing…',
      emptyEditorClass: 'is-editor-empty',
    }),
    Markdown,
    DocumentFindHighlight,
    // Pandoc-like pack. Subscript last so its tokenizer is tried first for `~`.
    PandocStrike,
    Superscript,
    PandocUnderline,
    SmallCaps,
    MathInline,
    MathBlock,
    Citation,
    Subscript,
  ];

  // NoteLink is the TipTap `link` mark — poems still need it for `note:` citations
  // even though web links are disabled.
  if (allowWebLinks || allowNotes) {
    extensions.push(
      NoteLink.configure({
        openOnClick: false,
        autolink: false,
        linkOnPaste: allowWebLinks,
        protocols: [...SAFE_LINK_PROTOCOLS],
        isAllowedUri: (url, ctx) => {
          if (!isSafeEditorLinkHref(url)) return false;
          if (!allowWebLinks && !isNoteLinkHref(url)) return false;
          return ctx.defaultValidate(url);
        },
        validate: (url) => {
          if (!isSafeEditorLinkHref(url)) return false;
          if (!allowWebLinks && !isNoteLinkHref(url)) return false;
          return true;
        },
      }),
    );
  }

  if (canDocumentHaveChapters(documentType)) {
    extensions.push(ChapterMarker);
  }

  if (allowNotes) {
    extensions.push(ChapterEndNotes);
  }

  return extensions;
}
