import { useState } from 'react';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { useTranslations } from '@/i18n/hooks';
import type { ResolvedDocumentNote } from 'ts-shared';
import { ModeToggle } from '@/components/RichTextEditor/chrome/EditorModeToggle';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import { NoteBodyEditor } from './NoteBodyEditor';

interface DocumentNotePanelProps {
  note: ResolvedDocumentNote | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (body: string) => void;
  onDelete: () => void;
  /** Insert a citation link for this note at the editor cursor. */
  onCiteAtCursor?: () => void;
  /** Jump to the first in-document citation for a linked note. */
  onGoToCitation?: () => void;
  isReadOnly?: boolean;
}

export function DocumentNotePanel({
  note,
  isOpen,
  onClose,
  onSave,
  onDelete,
  onCiteAtCursor,
  onGoToCitation,
  isReadOnly = false,
}: DocumentNotePanelProps) {
  const t = useTranslations();
  const [draft, setDraft] = useState(() => note?.body ?? '');
  const [mode, setMode] = useState<EditorMode>('visual');
  // Keep the last note while the panel slides out.
  const [cachedNote, setCachedNote] = useState(note);
  const [draftNoteId, setDraftNoteId] = useState(note?.id);
  const [draftNoteBody, setDraftNoteBody] = useState(note?.body);

  if (note && note !== cachedNote) {
    setCachedNote(note);
  }

  if (note && (note.id !== draftNoteId || note.body !== draftNoteBody)) {
    setDraftNoteId(note.id);
    setDraftNoteBody(note.body);
    setDraft(note.body);
  }

  if (!cachedNote) return null;

  const titleParts: string[] = [];
  if (cachedNote.displayNumber !== undefined) {
    titleParts.push(`${t('documents.noteLabel')} ${cachedNote.displayNumber}`);
  } else {
    titleParts.push(t('documents.noteLabel'));
  }
  if (cachedNote.scope.type === 'chapter' && cachedNote.scope.chapterTitle) {
    titleParts.push(cachedNote.scope.chapterTitle);
  }

  const modeToggle = !isReadOnly ? (
    <ModeToggle
      mode={mode}
      onChange={setMode}
      testId="note-editor-mode-toggle"
      visualTestId="note-editor-mode-visual"
      sourceTestId="note-editor-mode-source"
    />
  ) : null;

  return (
    <Panel
      isOpen={isOpen}
      onClose={onClose}
      title={titleParts.join(' · ')}
      footer={
        !isReadOnly || onGoToCitation ? (
          <>
            {!isReadOnly ? (
              <Button type="button" variant="secondary" onClick={onDelete}>
                {t('common.delete')}
              </Button>
            ) : null}
            {onGoToCitation ? (
              <Button
                type="button"
                variant="secondary"
                onClick={onGoToCitation}
                data-testid="goto-note-citation"
              >
                {t('documents.goToCitation')}
              </Button>
            ) : null}
            {!isReadOnly && onCiteAtCursor ? (
              <Button
                type="button"
                variant="secondary"
                onClick={onCiteAtCursor}
                data-testid="cite-note-at-cursor"
              >
                {t('documents.citeAtCursor')}
              </Button>
            ) : null}
            {!isReadOnly ? (
              <Button type="button" onClick={() => onSave(draft)}>
                {t('common.save')}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        {mode === 'visual' ? (
          <NoteBodyEditor
            key={`${cachedNote.id}:${draftNoteBody ?? ''}`}
            markdown={draft}
            onChange={setDraft}
            editable={!isReadOnly}
            mode={mode}
            toolbarEnd={modeToggle ?? undefined}
          />
        ) : (
          <>
            {modeToggle ? <div className="flex items-center justify-end">{modeToggle}</div> : null}
            <textarea
              data-testid="note-panel-body"
              className="w-full min-h-80 rounded-md border border-border-default bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 font-mono"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              readOnly={isReadOnly}
              placeholder={t('documents.noteBodyPlaceholder')}
            />
          </>
        )}
      </div>
    </Panel>
  );
}
