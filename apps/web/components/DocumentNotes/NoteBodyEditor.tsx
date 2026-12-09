import { useEffect, type ReactNode } from 'react';
import clsx from 'clsx';
import { Bold, Italic, List, ListOrdered } from 'lucide-react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { useTranslations } from '@/i18n/hooks';
import { createNoteBodyEditorExtensions } from './noteBodyEditorExtensions';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import {
  formatToolbarBtnClassName,
  formatToolbarIconClassName,
  formatToolbarSepClassName,
} from '@/components/RichTextEditor/helpers/formatToolbarClasses';

type NoteBodyEditorProps = {
  markdown: string;
  onChange: (markdown: string) => void;
  editable?: boolean;
  /** Visual-only formatting; parent owns the mode toggle. */
  mode: EditorMode;
  /** Renders on the same row as the format toolbar (e.g. mode toggle), right-aligned. */
  toolbarEnd?: ReactNode;
  /** Optional selection bubble / floating actions (e.g. Codex post-it create). */
  renderSelectionMenu?: (editor: Editor) => ReactNode;
  className?: string;
};

type FormatButtonProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  testId?: string;
};

function FormatButton({ label, active, disabled, onClick, children, testId }: FormatButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
      className={formatToolbarBtnClassName}
    >
      {children}
    </button>
  );
}

function NoteFormatToolbar({ editor, disabled }: { editor: Editor | null; disabled: boolean }) {
  const t = useTranslations();
  const formatDisabled = disabled || !editor;

  return (
    <div
      className="flex flex-wrap items-center gap-0.5"
      role="toolbar"
      aria-label={t('documents.formatToolbar')}
      data-testid="note-format-toolbar"
    >
      <FormatButton
        label={t('documents.formatBold')}
        active={editor?.isActive('bold')}
        disabled={formatDisabled}
        testId="note-format-bold"
        onClick={() => editor?.chain().focus().toggleBold().run()}
      >
        <Bold className={formatToolbarIconClassName} />
      </FormatButton>
      <FormatButton
        label={t('documents.formatItalic')}
        active={editor?.isActive('italic')}
        disabled={formatDisabled}
        testId="note-format-italic"
        onClick={() => editor?.chain().focus().toggleItalic().run()}
      >
        <Italic className={formatToolbarIconClassName} />
      </FormatButton>
      <span className={clsx(formatToolbarSepClassName, 'mx-1 h-4')} aria-hidden />
      <FormatButton
        label={t('documents.formatBulletList')}
        active={editor?.isActive('bulletList')}
        disabled={formatDisabled}
        testId="note-format-bullet-list"
        onClick={() => editor?.chain().focus().toggleBulletList().run()}
      >
        <List className={formatToolbarIconClassName} />
      </FormatButton>
      <FormatButton
        label={t('documents.formatOrderedList')}
        active={editor?.isActive('orderedList')}
        disabled={formatDisabled}
        testId="note-format-ordered-list"
        onClick={() => editor?.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className={formatToolbarIconClassName} />
      </FormatButton>
    </div>
  );
}

export function NoteBodyEditor({
  markdown,
  onChange,
  editable = true,
  mode,
  toolbarEnd,
  renderSelectionMenu,
  className,
}: NoteBodyEditorProps) {
  const t = useTranslations();
  const editor = useEditor({
    extensions: createNoteBodyEditorExtensions(),
    content: markdown,
    contentType: 'markdown',
    editable,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: clsx(
          'note-body-editor__prose min-h-[280px] outline-none',
          '[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5',
          '[&_p]:my-1 [&_li]:my-0.5',
        ),
        'data-testid': 'note-panel-body-visual',
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getMarkdown());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  const showChrome = editable || (toolbarEnd !== null && toolbarEnd !== undefined);

  return (
    <div className={clsx('note-body-editor flex flex-col gap-2', className)}>
      {showChrome ? (
        <div className="flex min-w-0 items-center gap-2">
          {editable ? (
            <div className="min-w-0 flex-1 overflow-x-auto">
              <NoteFormatToolbar editor={editor} disabled={mode !== 'visual'} />
            </div>
          ) : (
            <div className="min-w-0 flex-1" />
          )}
          {toolbarEnd ? <div className="shrink-0">{toolbarEnd}</div> : null}
        </div>
      ) : null}
      <div
        className={clsx(
          'rounded-md border border-border-default bg-surface px-3 py-2 text-sm',
          'text-text-primary focus-within:ring-2 focus-within:ring-accent/40',
        )}
      >
        {editor ? (
          <>
            <EditorContent editor={editor} />
            {renderSelectionMenu?.(editor)}
          </>
        ) : (
          <p className="text-text-secondary">{t('documents.noteBodyPlaceholder')}</p>
        )}
      </div>
    </div>
  );
}
