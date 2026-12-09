/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it, vi } from 'vitest';
import type { EditorView } from '@tiptap/pm/view';
import { handleFacingMirrorClick } from '@/lib/document-layout/facing-mirror-clicks';

function buildFacingMirrorDom() {
  const canvas = document.createElement('div');
  canvas.className = 'document-page-canvas';

  const source = document.createElement('div');
  source.className = 'ProseMirror';
  const realEndnote = document.createElement('button');
  realEndnote.className = 'document-chapter-endnote';
  realEndnote.setAttribute('data-chapter-endnote-id', 'note-a');
  const onEdit = vi.fn();
  realEndnote.addEventListener('click', onEdit);
  source.append(realEndnote);

  const mirror = document.createElement('div');
  mirror.className = 'document-page-sheet__mirror';
  const mirroredEndnote = document.createElement('button');
  mirroredEndnote.className = 'document-chapter-endnote';
  mirroredEndnote.setAttribute('data-chapter-endnote-id', 'note-a');
  mirror.append(mirroredEndnote);

  canvas.append(source, mirror);
  document.body.append(canvas);

  return { source, mirroredEndnote, onEdit, cleanup: () => canvas.remove() };
}

describe('handleFacingMirrorClick', () => {
  it('forwards mirrored endnote clicks to the real TipTap button', () => {
    const { source, mirroredEndnote, onEdit, cleanup } = buildFacingMirrorDom();
    const view = { dom: source } as unknown as EditorView;

    expect(handleFacingMirrorClick(view, mirroredEndnote, () => undefined)).toBe(true);
    expect(onEdit).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('activates mirrored citation links', () => {
    const mirror = document.createElement('div');
    mirror.className = 'document-page-sheet__mirror';
    const link = document.createElement('span');
    link.setAttribute('data-note-link', '');
    link.setAttribute('data-note-id', 'note-b');
    mirror.append(link);
    document.body.append(mirror);

    const activate = vi.fn();
    const view = { dom: document.createElement('div') } as unknown as EditorView;
    expect(handleFacingMirrorClick(view, link, activate)).toBe(true);
    expect(activate).toHaveBeenCalledWith(view, 'note-b');
    mirror.remove();
  });

  it('ignores clicks outside facing mirrors', () => {
    const endnote = document.createElement('button');
    endnote.className = 'document-chapter-endnote';
    const view = { dom: document.createElement('div') } as unknown as EditorView;
    expect(handleFacingMirrorClick(view, endnote, () => undefined)).toBe(false);
  });
});
