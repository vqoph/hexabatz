import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { Editor } from '@tiptap/react';
import type { EditHereTooltipState } from '../../chrome/EditHereTooltip';
import {
  isPagesPreviewInteractiveTarget,
  resolvePagesPreviewClick,
} from '../../reader/pagesPreviewClick';

type UsePagesPreviewEditHereParams = {
  pagesPreviewOnly: boolean;
  isReadOnly: boolean;
  editor: Editor | null;
  canvasScrollRef: RefObject<HTMLDivElement | null>;
  editHereTooltip: EditHereTooltipState | null;
  setEditHereTooltip: Dispatch<SetStateAction<EditHereTooltipState | null>>;
};

/** Pages preview: click text → floating "Edit here"; clear on scroll / leave preview. */
export function usePagesPreviewEditHere({
  pagesPreviewOnly,
  isReadOnly,
  editor,
  canvasScrollRef,
  editHereTooltip,
  setEditHereTooltip,
}: UsePagesPreviewEditHereParams) {
  useEffect(() => {
    if (!pagesPreviewOnly || isReadOnly || !editor) return;
    const canvas = canvasScrollRef.current;
    if (!canvas) return;

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (isPagesPreviewInteractiveTarget(event.target)) return;
      const anchor = resolvePagesPreviewClick(editor.view, canvas, event.clientX, event.clientY);
      if (!anchor) return;
      event.preventDefault();
      setEditHereTooltip({
        clientX: event.clientX,
        clientY: event.clientY,
        pos: anchor.pos,
        offsetFromTop: anchor.offsetFromTop,
      });
    };

    canvas.addEventListener('click', onClick);
    const onScroll = () => setEditHereTooltip(null);
    canvas.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('scroll', onScroll);
    };
  }, [pagesPreviewOnly, isReadOnly, editor, canvasScrollRef, setEditHereTooltip]);

  // Leave pages preview (e.g. mobile forces scroll): drop tooltip without an effect.
  if (!pagesPreviewOnly && editHereTooltip !== null) {
    setEditHereTooltip(null);
  }
}
