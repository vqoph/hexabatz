import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { GripVertical, Pencil } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import { DOCUMENT_INTERACTIVE_ATTR } from '../helpers/documentInteractive';
import { escapeChapterTitle } from '../helpers/markdownWire';

export function ChapterMarkerView({ node, selected, updateAttributes, editor }: NodeViewProps) {
  const t = useTranslations();
  const title = typeof node.attrs.title === 'string' ? node.attrs.title : '';
  const displayTitle = title || 'Untitled';
  const editable = editor.isEditable;

  const rename = () => {
    if (!editable) return;
    const next = window.prompt(t('documents.editChapter'), title);
    if (next === null) return;
    const escaped = escapeChapterTitle(next);
    if (!escaped || escaped === title) return;
    updateAttributes({ title: escaped });
  };

  return (
    <NodeViewWrapper
      as="div"
      className={clsx('document-chapter-marker', selected && 'document-chapter-marker--selected')}
      data-chapter-marker=""
      data-testid="chapter-marker"
      data-title={title}
      contentEditable={false}
    >
      {editable ? (
        <span
          className="document-chapter-marker__handle"
          data-drag-handle=""
          draggable
          contentEditable={false}
        >
          <GripVertical className="document-chapter-marker__handle-icon" aria-hidden />
        </span>
      ) : null}
      <span
        className="document-chapter-marker__label"
        onDoubleClick={editable ? rename : undefined}
      >
        <span className="document-chapter-marker__title">{displayTitle}</span>
      </span>
      {editable ? (
        <button
          type="button"
          className="document-chapter-marker__edit"
          {...{ [DOCUMENT_INTERACTIVE_ATTR]: '' }}
          onClick={rename}
          aria-label={t('documents.editChapter')}
          contentEditable={false}
        >
          <Pencil className="document-chapter-marker__edit-icon" aria-hidden />
        </button>
      ) : null}
    </NodeViewWrapper>
  );
}
