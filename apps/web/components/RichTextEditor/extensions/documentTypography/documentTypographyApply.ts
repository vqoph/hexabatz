import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { TextSelection, type Transaction } from '@tiptap/pm/state';
import { requireHexabatzCoreWasm, type TypographyLocale } from 'ts-shared';
import {
  recordTypographyCaretLocalPass,
  recordTypographyFullPass,
} from '../../helpers/editorPerfCounters';

const PROTECTED_MARKS = new Set(['link', 'code']);
const SKIP_PARENTS = new Set(['codeBlock']);
const CARET_CHAR_FALLBACK = 4_000;
const CARET_PARAGRAPH_RADIUS = 2;

type TypographyApply = (text: string, locale?: string | null) => string;

type TextReplacement = {
  from: number;
  to: number;
  oldText: string;
  text: string;
};

function isProtectedText(node: ProseMirrorNode): boolean {
  return node.marks.some((mark) => PROTECTED_MARKS.has(mark.type.name));
}

/**
 * Map a caret offset through a whole-node typography rewrite.
 * Prefix `apply` is approximate when rules look ahead, but keeps the caret
 * near the edit instead of at the end of the ReplaceStep.
 */
function mapLocalOffsetThroughTypography(
  apply: TypographyApply,
  oldText: string,
  locale: TypographyLocale,
  localOffset: number,
  newLength: number,
): number {
  const clamped = Math.max(0, Math.min(localOffset, oldText.length));
  const mapped = apply(oldText.slice(0, clamped), locale).length;
  return Math.max(0, Math.min(mapped, newLength));
}

function remapPosInReplacement(
  apply: TypographyApply,
  item: TextReplacement,
  locale: TypographyLocale,
  pos: number,
): number | null {
  if (pos < item.from || pos > item.to) return null;
  const local = mapLocalOffsetThroughTypography(
    apply,
    item.oldText,
    locale,
    pos - item.from,
    item.text.length,
  );
  return item.from + local;
}

function applyTypographyInRange(
  tr: Transaction,
  locale: TypographyLocale,
  from: number,
  to: number,
): boolean {
  const replacements: TextReplacement[] = [];
  const apply = requireHexabatzCoreWasm().applyDocumentTypography;
  tr.doc.nodesBetween(from, to, (node, pos, parent) => {
    if (parent && SKIP_PARENTS.has(parent.type.name)) return false;
    if (!node.isText || !node.text) return;
    if (isProtectedText(node)) return;
    const next = apply(node.text, locale);
    if (next !== node.text) {
      replacements.push({
        from: pos,
        to: pos + node.nodeSize,
        oldText: node.text,
        text: next,
      });
    }
  });
  if (replacements.length === 0) return false;
  // Reverse order keeps earlier absolute positions stable as later nodes change length.
  for (let index = replacements.length - 1; index >= 0; index -= 1) {
    const item = replacements[index];
    if (!item) continue;
    const { anchor, head } = tr.selection;
    const remappedAnchor = remapPosInReplacement(apply, item, locale, anchor);
    const remappedHead = remapPosInReplacement(apply, item, locale, head);
    tr.insertText(item.text, item.from, item.to);
    if (remappedAnchor !== null || remappedHead !== null) {
      tr.setSelection(
        TextSelection.create(
          tr.doc,
          remappedAnchor ?? tr.selection.anchor,
          remappedHead ?? tr.selection.head,
        ),
      );
    }
  }
  return true;
}

/** Replace unprotected text nodes with locale typography. Returns whether the tr changed. */
export function applyTypographyToTransaction(tr: Transaction, locale: TypographyLocale): boolean {
  recordTypographyFullPass();
  return applyTypographyInRange(tr, locale, 0, tr.doc.content.size);
}

function isTextblock(node: ProseMirrorNode): boolean {
  return node.isTextblock;
}

function caretTypographyRange(doc: ProseMirrorNode, anchor: number): { from: number; to: number } {
  const clamped = Math.max(0, Math.min(anchor, doc.content.size));
  let paragraphIndex = 0;
  let targetParagraph = 0;
  const paragraphStarts: number[] = [];

  doc.forEach((node, offset) => {
    if (!isTextblock(node)) return;
    paragraphStarts.push(offset);
    const start = offset;
    const end = offset + node.nodeSize;
    if (clamped >= start && clamped <= end) {
      targetParagraph = paragraphIndex;
    }
    paragraphIndex += 1;
  });

  if (paragraphStarts.length === 0) {
    const from = Math.max(0, clamped - CARET_CHAR_FALLBACK);
    const to = Math.min(doc.content.size, clamped + CARET_CHAR_FALLBACK);
    return { from, to };
  }

  const lower = Math.max(0, targetParagraph - CARET_PARAGRAPH_RADIUS);
  const upper = Math.min(paragraphStarts.length - 1, targetParagraph + CARET_PARAGRAPH_RADIUS);
  const from = paragraphStarts[lower] ?? 0;
  const lastStart = paragraphStarts[upper] ?? from;
  const lastNode = doc.nodeAt(lastStart);
  const to = lastNode
    ? lastStart + lastNode.nodeSize
    : Math.min(doc.content.size, clamped + CARET_CHAR_FALLBACK);
  return { from, to: Math.min(doc.content.size, to) };
}

export function applyTypographyNearSelection(
  tr: Transaction,
  locale: TypographyLocale,
  selectionAnchor: number,
): boolean {
  const { from, to } = caretTypographyRange(tr.doc, selectionAnchor);
  if (from === 0 && to >= tr.doc.content.size) {
    return applyTypographyToTransaction(tr, locale);
  }
  recordTypographyCaretLocalPass();
  return applyTypographyInRange(tr, locale, from, to);
}

export function transactionNeedsFullTypographyPass(transactions: readonly Transaction[]): boolean {
  return transactions.some((tr) => {
    if (!tr.docChanged) return false;
    if (tr.getMeta('paste') === true) return true;
    const steps = tr.steps.length;
    if (steps === 0) return false;
    const beforeLines = tr.before.content.childCount;
    const afterLines = tr.doc.content.childCount;
    if (Math.abs(afterLines - beforeLines) > 1) return true;
    return false;
  });
}
