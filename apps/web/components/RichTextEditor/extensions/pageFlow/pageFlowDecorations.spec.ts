import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { DIALOGUE_MARK } from 'ts-shared';
import { Dialogue } from '../Dialogue';
import { breakIsInsideTextblock, resolvePageFlowWidgetPos } from './pageFlowDecorations';

function dialogueEditor(content: string): Editor {
  return new Editor({
    extensions: [
      StarterKit.configure({ trailingNode: false, gapcursor: false }),
      Dialogue,
      Markdown,
    ],
    content,
    contentType: 'markdown',
  });
}

describe('pageFlowDecorations dialogue break placement', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
  });

  it('moves a content-start break before the dialogue node (no orphan leading dash)', () => {
    editor = dialogueEditor(`${DIALOGUE_MARK} Salut les nuls !\n\n${DIALOGUE_MARK} Ah oui ?`);

    const doc = editor.state.doc;
    let dialoguePos = -1;
    doc.descendants((node, pos) => {
      if (node.type.name === 'dialogue' && dialoguePos < 0) {
        dialoguePos = pos;
        return false;
      }
      return true;
    });
    expect(dialoguePos).toBeGreaterThanOrEqual(0);

    const contentStart = dialoguePos + 1;
    expect(doc.resolve(contentStart).parentOffset).toBe(0);
    expect(breakIsInsideTextblock(doc, contentStart)).toBe(false);

    const widgetPos = resolvePageFlowWidgetPos(doc, contentStart);
    expect(widgetPos).toBe(dialoguePos);
    expect(breakIsInsideTextblock(doc, widgetPos)).toBe(false);
  });

  it('keeps mid-dialogue breaks inside the textblock', () => {
    editor = dialogueEditor(
      `${DIALOGUE_MARK} Ah oui ? et quel genre de livre ? lui répond Autrois`,
    );

    const doc = editor.state.doc;
    let dialoguePos = -1;
    let dialogueSize = 0;
    doc.descendants((node, pos) => {
      if (node.type.name === 'dialogue') {
        dialoguePos = pos;
        dialogueSize = node.content.size;
        return false;
      }
      return true;
    });

    const mid = dialoguePos + 1 + Math.min(8, Math.max(1, dialogueSize - 1));
    expect(breakIsInsideTextblock(doc, mid)).toBe(true);
    expect(resolvePageFlowWidgetPos(doc, mid)).toBe(mid);
  });
});
