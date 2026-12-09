import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { DOCUMENT_INTERACTIVE_ATTR } from '../../helpers/documentInteractive';
import { createEndNotesWidget } from './chapterEndNotesDom';
import {
  chapterEndNotesWidgetKey,
  collectChapterEndNotePlacements,
  type ChapterEndNotesStorage,
} from './chapterEndNotesPlacement';

export function buildDecorations(
  doc: ProseMirrorNode,
  storage: ChapterEndNotesStorage,
): DecorationSet {
  const placements = collectChapterEndNotePlacements(doc, storage.notes);
  if (placements.length === 0) return DecorationSet.empty;

  const widgets = placements.map((placement, slot) =>
    Decoration.widget(
      placement.pos,
      () => createEndNotesWidget(placement.pos, placement.notes, storage),
      {
        // After-block gap: stick to the previous top-level node (not the next marker).
        side: -1,
        ignoreSelection: true,
        key: chapterEndNotesWidgetKey(
          placement.notes,
          storage.viewMode,
          storage.citationStyle,
          slot,
        ),
        stopEvent: (event) => {
          const target = event.target;
          return (
            target instanceof Element && target.closest(`[${DOCUMENT_INTERACTIVE_ATTR}]`) !== null
          );
        },
      },
    ),
  );

  return DecorationSet.create(doc, widgets);
}
