import { useRef, useState, type DragEvent } from 'react';
import { tagKey } from 'ts-shared';
import { reorderCodexTags } from '@/lib/codex/reorder-codex-tags';
import { CodexTagChip } from '@/components/DocumentCodex/tags/CodexTagChip';

const DRAG_INDEX_MIME = 'application/x-codex-tag-index';

export type CodexSelectedTagsRowProps = {
  tags: string[];
  onChange: (tags: string[]) => void;
  onToggle: (label: string) => void;
};

export function CodexSelectedTagsRow({ tags, onChange, onToggle }: CodexSelectedTagsRowProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const suppressToggleRef = useRef(false);

  const finishDrag = () => {
    setDragIndex(null);
    setDropIndex(null);
    suppressToggleRef.current = true;
    window.setTimeout(() => {
      suppressToggleRef.current = false;
    }, 0);
  };

  const handleDropOn = (toIndex: number, e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const raw = e.dataTransfer.getData(DRAG_INDEX_MIME);
    const fromIndex = raw === '' ? dragIndex : Number(raw);
    if (fromIndex === null || Number.isNaN(fromIndex)) {
      finishDrag();
      return;
    }
    onChange(reorderCodexTags(tags, fromIndex, toIndex));
    finishDrag();
  };

  return (
    <div className="flex flex-wrap gap-1.5" data-testid="codex-tag-selected-row">
      {tags.map((tag, index) => (
        <CodexTagChip
          key={`sel-${tagKey(tag)}-${index}`}
          label={tag}
          selected
          reorderable
          isDragging={dragIndex === index}
          isDropTarget={dropIndex === index && dragIndex !== null && dragIndex !== index}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData(DRAG_INDEX_MIME, String(index));
            setDragIndex(index);
          }}
          onDragEnd={finishDrag}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            setDropIndex(index);
          }}
          onDragLeave={() => {
            setDropIndex((current) => (current === index ? null : current));
          }}
          onDrop={(e) => handleDropOn(index, e)}
          onToggle={() => {
            if (suppressToggleRef.current) return;
            onToggle(tag);
          }}
        />
      ))}
    </div>
  );
}
